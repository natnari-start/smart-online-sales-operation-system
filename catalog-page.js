import {groups} from './platforms.js';
import {demoClient} from './supabase-demo.js';
import {catalogRequest} from './catalog-api.js';
import {assess, availability} from './catalog-model.js';

const find = (id) => document.getElementById(id);
const status = find('catalog-status');
const editor = find('catalog-editor');
const fields = find('product-fields');
const store = find('catalog-store');
const form = find('product-form');
const platform = find('platform-filter');
const providers = groups.flatMap(([, entries])=>entries.map(([name])=>name));
const detailFields = {
  search_terms:'คำค้น',brand:'แบรนด์',model:'รุ่น',size:'ขนาดสินค้า',highlights:'จุดเด่น',
  material:'วัสดุหรือส่วนประกอบ',usage:'วิธีใช้',box:'สิ่งที่ได้รับในกล่อง',
  cautions:'ข้อควรระวัง',warranty:'การรับประกัน',returns:'เงื่อนไขคืนสินค้า'
};
const shippingFields = {
  weight:'น้ำหนักหลังแพ็ก (กก.)',width:'กว้าง (ซม.)',length:'ยาว (ซม.)',
  height:'สูง (ซม.)',preparation_days:'เวลาเตรียมสินค้า (วัน)'
};
const mediaTypes = {cover:'รูปปก',gallery:'รูปหลายมุม',variant:'รูปตัวเลือก',video:'วิดีโอ'};
let session;
let memberships = [];
let products = [];
let current;
let requirements;
let editors;

function node(tag, text) {
  const elm = document.createElement(tag);
  if (text != null) elm.textContent = text;
  return elm;
}
function options(select, entries) {
  select.replaceChildren(...entries.map(([value,label])=>{
    const option = node('option',label);
    option.value = value;
    return option;
  }));
}
function field(container, label, name, value, type='text', attrs={}) {
  const wrapper = node('label',label);
  const input = node('input');
  Object.assign(input,{name,type,...attrs});
  if (type === 'checkbox') input.checked = Boolean(value);
  else input.value = value ?? '';
  wrapper.append(input);
  container.append(wrapper);
  return input;
}
function choice(container, label, name, value, entries) {
  const wrapper = node('label',label);
  const select = node('select');
  select.name = name;
  options(select,entries);
  if (value != null) select.value = value;
  wrapper.append(select);
  container.append(wrapper);
}
function section(parent, label) {
  const block = node('fieldset');
  const grid = node('div');
  grid.className = 'catalog-fields';
  block.append(node('legend',label),grid);
  parent.append(block);
  return {block,grid};
}
function button(label, callback) {
  const item = node('button',label);
  item.type = 'button';
  item.addEventListener('click',callback);
  return item;
}
function value(group,name) {
  return group.querySelector('[name="'+name+'"]').value.trim();
}
function checked(group,name) {
  return group.querySelector('[name="'+name+'"]').checked;
}
function numeric(group,name) {
  const raw = value(group,name);
  return raw === '' ? null : Number(raw);
}
function named(group,names) {
  return Object.fromEntries(Object.keys(names).map(name=>[name,value(group,name)]));
}
function dateInput(raw) {
  if (!raw) return '';
  const date = new Date(raw);
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function canEdit() {
  return ['editor','manager'].includes(memberships.find(member=>member.store_id===store.value)?.role);
}
function configureSection(group,label,render,existing,min) {
  const list = node('div');
  group.block.append(list);
  function append(data) {
    const row = render(list,data);
    row.block.append(button('นำรายการนี้ออก',()=>{
      if (list.children.length <= min) return;
      row.block.remove();
      showPreview();
    }));
    return row.block;
  }
  for (const item of existing) append(item);
  if (list.children.length < min) append({});
  group.block.append(button(label,()=>{append({});showPreview();}));
  return list;
}
function variantEditor(parent,v) {
  const group = section(parent,'ตัวเลือกสินค้า');
  group.block.dataset.id = v.id ?? '';
  field(group.grid,'SKU','sku',v.sku,'text',{required:true});
  for(const [name,label] of Object.entries({color:'สี',size:'ไซซ์',model:'รุ่นตัวเลือก',pack:'จำนวนต่อแพ็ก'})){
    field(group.grid,label,name,v.attributes?.[name],name==='pack'?'number':'text',name==='pack'?{min:1,step:1}:{});
  }
  field(group.grid,'ราคา','price',v.price,'number',{min:0,step:0.01});
  field(group.grid,'สกุลเงิน','currency',v.currency ?? 'THB','text',{required:true,pattern:'[A-Z]{3}',maxLength:3});
  field(group.grid,'จำนวนพร้อมขาย','stock',v.stock,'number',{min:0,step:1});
  field(group.grid,'แหล่งอ้างอิงราคา','price_source',v.price_source);
  field(group.grid,'แหล่งอ้างอิงสต๊อก','stock_source',v.stock_source);
  field(group.grid,'ยืนยันราคา','confirm_price',false,'checkbox');
  field(group.grid,'ยืนยันสต๊อก','confirm_stock',false,'checkbox');
  field(group.grid,'ราคาโปรโมชัน','promotion_price',v.promotion_price,'number',{min:0,step:0.01});
  field(group.grid,'เริ่มโปรโมชัน','promotion_start',dateInput(v.promotion_start),'datetime-local');
  field(group.grid,'สิ้นสุดโปรโมชัน','promotion_end',dateInput(v.promotion_end),'datetime-local');
  if (v.price_verified_at || v.stock_verified_at) {
    group.block.append(node('p',[v.price_verified_at && 'ตรวจราคา '+new Date(v.price_verified_at).toLocaleString('th-TH'),
      v.stock_verified_at && 'ตรวจสต๊อก '+new Date(v.stock_verified_at).toLocaleString('th-TH')].filter(Boolean).join(' · ')));
  }
  return group;
}
function readVariant(group) {
  const dateValue = (name)=>{
    const raw = value(group,name);
    return raw ? new Date(raw).toISOString() : null;
  };
  const result = {
    ...(group.dataset.id ? {id:group.dataset.id} : {}),
    sku:value(group,'sku'),
    attributes:{...named(group,{color:'',size:'',model:''}),pack:numeric(group,'pack')},
    price:numeric(group,'price'),currency:value(group,'currency'),stock:numeric(group,'stock'),
    price_source:value(group,'price_source'), stock_source:value(group,'stock_source'),
    confirm_price:checked(group,'confirm_price'),confirm_stock:checked(group,'confirm_stock'),
    promotion_price:numeric(group,'promotion_price'),promotion_start:dateValue('promotion_start'),promotion_end:dateValue('promotion_end')
  };
  return result;
}
function mediaEditor(parent,m) {
  const group = section(parent,'สื่อสินค้า');
  choice(group.grid,'ประเภท','kind',m.kind,Object.entries(mediaTypes));
  field(group.grid,'ลิงก์สื่อ HTTPS ที่ได้รับอนุญาต','url',m.url,'url',{required:true});
  field(group.grid,'SKU ตัวเลือก (ถ้ามี)','sku',m.sku);
  return group;
}
function linkEditor(parent,l) {
  const group = section(parent,'รหัสสินค้าในช่องทาง');
  choice(group.grid,'แพลตฟอร์ม','platform',l.platform,providers.map(name=>[name,name]));
  field(group.grid,'รหัสร้านปลายทาง','channel_shop',l.channel_shop,'text',{required:true});
  field(group.grid,'รหัสสินค้าปลายทาง','external_product',l.external_product,'text',{required:true});
  field(group.grid,'รหัสตัวเลือกปลายทาง','external_variant',l.external_variant);
  field(group.grid,'SKU กลาง','sku',l.sku,'text',{required:true});
  return group;
}
function dataFromForm() {
  const {info,shipping,variants,media,links,document} = editors;
  return {
    p_store:store.value,p_id:current?.id ?? null,p_revision:current?.revision ?? null,
    p_name:value(info,'name'),p_category:value(info,'category'),
    p_details:{...named(info,detailFields),channel_requirements:requirements},
    p_shipping:{...Object.fromEntries(Object.keys(shippingFields).map(key=>[key,numeric(shipping,key)])),preorder:checked(shipping,'preorder')},
    p_variants:[...variants.children].map(readVariant),
    p_media:[...media.children].map(row=>named(row,{kind:'',url:'',sku:''})),
    p_links:[...links.children].map(row=>named(row,{platform:'',channel_shop:'',external_product:'',external_variant:'',sku:''})),
    p_document:named(document,{registration:'',storage_path:''})
  };
}
function displayVariants(payload) {
  return payload.p_variants.map(v=>{
    const old = current?.catalog_variants.find(item=>item.id===v.id);
    const stablePrice = old && old.price != null && v.price != null && Number(old.price)===v.price
      && old.currency===v.currency && (old.price_source ?? '')===v.price_source;
    const stableStock = old && old.stock===v.stock && (old.stock_source ?? '')===v.stock_source;
    return {...v,price_verified_at:stablePrice ? old.price_verified_at : null,
      stock_verified_at:stableStock ? old.stock_verified_at : null};
  });
}
function showPreview() {
  if (editor.hidden || !editors) return;
  const payload = dataFromForm();
  const evaluated = assess({
    name:payload.p_name,category:payload.p_category,details:payload.p_details,
    shipping:payload.p_shipping,media:payload.p_media,catalog_variants:displayVariants(payload),
    catalog_channel_links:payload.p_links
  },platform.value);
  find('product-readiness').textContent =
    (evaluated.base.length ? 'ตอบแชท · ขาด '+evaluated.base.join(', ') : 'พร้อมใช้ตอบแชท')
    +'\n'+(evaluated.listing.length ? 'ลงขาย · ขาด '+evaluated.listing.join(', ') : 'พร้อมเตรียมลงขาย');
  find('product-preview').textContent = JSON.stringify({ai:evaluated.ai,listing:evaluated.listingPreview},null,2);
}
function edit(product) {
  current = product;
  requirements = structuredClone(product?.details?.channel_requirements ?? {});
  fields.replaceChildren();
  const info = section(fields,'ข้อมูลหลัก').grid;
  field(info,'ชื่อสินค้า','name',product?.name,'text',{required:true});
  field(info,'หมวดหมู่','category',product?.category);
  for (const [name,label] of Object.entries(detailFields)) field(info,label,name,product?.details?.[name]);
  const shipping = section(fields,'การจัดส่ง · หน่วย กก. และ ซม.').grid;
  for (const [name,label] of Object.entries(shippingFields)) field(shipping,label,name,product?.shipping?.[name],
    'number',name==='preparation_days'?{min:0,step:1}:{min:0.001,step:0.001});
  field(shipping,'พรีออเดอร์','preorder',product?.shipping?.preorder,'checkbox');
  const variants = configureSection(section(fields,'ราคาและสต๊อก'),'เพิ่มตัวเลือก',variantEditor,product?.catalog_variants ?? [],1);
  const media = configureSection(section(fields,'รูปภาพและวิดีโอ'),'เพิ่มสื่อ',mediaEditor,product?.media ?? [],0);
  const mappings = (product?.catalog_channel_links ?? []).map(l=>({...l,sku:product.catalog_variants.find(v=>v.id===l.variant_id)?.sku}));
  const links = configureSection(section(fields,'จับคู่ SKU กับช่องทาง'),'เพิ่มการจับคู่',linkEditor,mappings,0);
  const document = section(fields,'เอกสารภายใน · เฉพาะผู้แก้ไข').grid;
  const storedDocument = Array.isArray(product?.catalog_documents) ? product.catalog_documents[0] : product?.catalog_documents;
  field(document,'เลขทะเบียน','registration',storedDocument?.registration);
  field(document,'พาธไฟล์ในพื้นที่ส่วนตัว','storage_path',storedDocument?.storage_path);
  const review = section(fields,'ความพร้อมรายช่องทาง').grid;
  const selector = node('div');
  choice(selector,'ช่องทางที่ตรวจ','review_platform',platform.value,providers.map(name=>[name,name]));
  review.append(selector);
  const selected = selector.querySelector('select');
  const reviewed = field(review,'ตรวจข้อกำหนดช่องทางแล้ว','checked',false,'checkbox');
  const required = field(review,'ช่องทางนี้ต้องใช้เอกสาร','registration',false,'checkbox');
  const verified = field(review,'ตรวจสอบเอกสารแล้ว','registrationVerified',false,'checkbox');
  function loadReview() {
    const entry = requirements[selected.value] ?? {};
    reviewed.checked=Boolean(entry.checked);
    required.checked=Boolean(entry.registration);
    verified.checked=Boolean(entry.registrationVerified);
  }
  selected.addEventListener('change',loadReview);
  for (const control of [reviewed,required,verified]) control.addEventListener('input',()=>{
    requirements[selected.value] = {checked:reviewed.checked,registration:required.checked,registrationVerified:verified.checked};
  });
  loadReview();
  editors = {info,shipping,variants,media,links,document};
  find('catalog-editor-title').textContent = product ? 'แก้ไข '+product.name : 'เพิ่มสินค้า';
  for (const control of fields.querySelectorAll('input,button,select')) control.disabled = !canEdit();
  find('product-save').hidden = !canEdit();
  editor.hidden = false;
  showPreview();
}
function showList() {
  const query = find('catalog-search').value.trim().toLowerCase();
  const category = find('category-filter').value;
  const readiness = find('readiness-filter').value;
  const results = find('catalog-results');
  results.replaceChildren();
  let complete = 0;
  let verified = 0;
  for (const product of products) {
    const check = assess(product,platform.value);
    if (!check.listing.length) complete++;
    if (product.catalog_variants.length && product.catalog_variants.every(v=>v.price_verified_at && v.stock_verified_at)) verified++;
    const searchable = [product.name,product.details?.search_terms,...product.catalog_variants.map(v=>v.sku)].join(' ').toLowerCase();
    if (!searchable.includes(query) || (category && product.category!==category)
      || (readiness==='ai' && check.base.length) || (readiness==='listing' && check.listing.length)
      || (readiness==='incomplete' && !check.listing.length)) continue;
    const row = node('li');
    row.append(button(product.name,()=>edit(product)),
      node('span', (check.base.length?'ตอบแชท · ข้อมูลไม่ครบ':'พร้อมใช้ตอบแชท')
       +' · '+(check.listing.length?'ลงขาย · ข้อมูลไม่ครบ':'พร้อมเตรียมลงขาย')
       +' · '+product.catalog_variants.map(v=>v.sku+' '+availability(v,product.shipping)).join(', ')));
    results.append(row);
  }
  if (!results.children.length) results.append(node('li','ไม่มีสินค้าตรงกับตัวกรอง'));
  find('catalog-metric').textContent = 'ความครบถ้วนสำหรับ '+platform.value+' · '+complete+'/'+products.length
    +(products.length?' ('+(100*complete/products.length).toFixed(1)+'%)':'')
    +' · ผ่านการยืนยันราคาและสต๊อก '+verified+'/'+products.length;
}
async function loadProducts() {
  const activeStore = store.value;
  const activeSession = session;
  const columns = '*,catalog_variants(*),catalog_channel_links(*),catalog_documents(*)';
  const rows = await catalogRequest(activeSession.token,'catalog_products?store_id=eq.'+encodeURIComponent(activeStore)+'&select='+encodeURIComponent(columns)+'&order=name');
  if (session!==activeSession || store.value!==activeStore) return;
  products = rows;
  options(find('category-filter'),[['','ทั้งหมด'],...[...new Set(products.map(p=>p.category).filter(Boolean))].sort().map(c=>[c,c])]);
  find('catalog-new').disabled = !canEdit();
  showList();
}
function checkPayload(payload) {
  for (const item of payload.p_media) {
    if (new URL(item.url).protocol !== 'https:') throw Error('ใช้ลิงก์สื่อ HTTPS เท่านั้น');
    if (item.kind==='variant' && !payload.p_variants.some(v=>v.sku.toLowerCase()===item.sku.toLowerCase())) {
      throw Error('รูปตัวเลือกต้องระบุ SKU ของสินค้านี้');
    }
  }
  for (const v of payload.p_variants) {
    if (v.confirm_price && (v.price==null || !v.price_source)) throw Error('ใส่ราคาและแหล่งอ้างอิงก่อนยืนยันราคา');
    if (v.confirm_stock && (v.stock==null || !v.stock_source)) throw Error('ใส่จำนวนและแหล่งอ้างอิงก่อนยืนยันสต๊อก');
    const promo = [v.promotion_price,v.promotion_start,v.promotion_end];
    if (promo.some(x=>x!=null) && (promo.some(x=>x==null) || v.price==null
      || v.promotion_price>v.price || v.promotion_end<=v.promotion_start)) throw Error('ตรวจราคาและช่วงเวลาโปรโมชัน');
  }
  const path = payload.p_document.storage_path;
  if (path && !path.startsWith(payload.p_store+'/')) throw Error('พาธไฟล์ต้องอยู่ในโฟลเดอร์ของร้านนี้');
}
options(platform,providers.map(name=>[name,name]));
platform.value='Shopify';
for (const id of ['catalog-search','category-filter','readiness-filter','platform-filter']) {
  find(id).addEventListener('input',()=>{showList();showPreview();});
}
find('catalog-login').addEventListener('submit',async event=>{
  event.preventDefault();
  const login=event.currentTarget;
  const submit=login.querySelector('button');
  const {email,password}=Object.fromEntries(new FormData(login));
  submit.disabled=true;
  status.textContent='กำลังเข้าสู่ระบบ…';
  try {
    session=await demoClient().signIn(email,password);
    memberships=await catalogRequest(session.token,'catalog_members?select=store_id,role,catalog_stores(name)');
    if (!memberships.length) throw Error('บัญชีนี้ยังไม่ได้รับสิทธิ์เข้าร้าน กรุณาติดต่อผู้ดูแล');
    options(store,memberships.map(m=>[m.store_id,m.catalog_stores?.name ?? m.store_id]));
    await loadProducts();
    find('login-panel').hidden=true;
    find('catalog-workspace').hidden=false;
    status.textContent='';
  } catch(error) {
    session=undefined;
    status.textContent=error.message;
  } finally {login.elements.password.value='';submit.disabled=false;}
});
find('catalog-logout').addEventListener('click',()=>{
  session=undefined;products=[];memberships=[];editor.hidden=true;fields.replaceChildren();
  find('catalog-workspace').hidden=true;find('login-panel').hidden=false;
  status.textContent='ออกจากระบบแล้ว';
});
store.addEventListener('change',async ()=>{
  products=[];editor.hidden=true;showList();
  find('catalog-new').disabled=true;
  try {await loadProducts();status.textContent='';} catch(error){status.textContent=error.message;}
});
find('catalog-new').addEventListener('click',()=>edit(null));
form.addEventListener('input',showPreview);
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!canEdit()) return;
  const savedFor=store.value;
  const activeSession=session;
  const save=find('product-save');
  save.disabled=true;
  store.disabled=true;
  find('catalog-new').disabled=true;
  const resultButtons=[...find('catalog-results').querySelectorAll('button')];
  for (const item of resultButtons) item.disabled=true;
  try {
    const payload=dataFromForm();
    checkPayload(payload);
    const id=await catalogRequest(activeSession.token,'rpc/catalog_save',payload);
    if (session!==activeSession || store.value!==savedFor) return;
    await loadProducts();
    if (session!==activeSession || store.value!==savedFor) return;
    const saved=products.find(product=>product.id===id);
    if (saved) edit(saved);
    status.textContent='บันทึกสินค้าแล้ว';
  } catch(error) {status.textContent=error.message;}
  finally {
    save.disabled=false;store.disabled=false;find('catalog-new').disabled=!canEdit();
    for (const item of resultButtons) item.disabled=false;
  }
});

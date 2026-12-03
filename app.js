import {groups, simulate} from './platforms.js';

function element(tag, value) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  return node;
}

const root = document.querySelector('#platforms');
const result = document.querySelector('#result');
const date = new Intl.DateTimeFormat('th-TH', {dateStyle:'short',timeStyle:'medium'});

for (const [label, platforms] of groups) {
  const section = element('section');
  const grid = element('div');
  grid.className = 'grid';
  section.append(element('h2',label),grid);
  root.append(section);

  for (const [name, url, capabilities, prerequisite] of platforms) {
    const card = element('article');
    const status = element('p','สถานะ · ยังไม่เชื่อม');
    const account = element('p','บัญชีร้าน · ยังไม่ได้ระบุ');
    const checked = element('p','ตรวจล่าสุด · —');
    const details = element('details');
    const table = element('table');
    const headings = table.createTHead().insertRow();
    for (const heading of ['ฟังก์ชัน','อ่าน','เขียน']) headings.append(element('th',heading));
    const rows = table.createTBody();
    for (const capability of capabilities) {
      const row = rows.insertRow();
      row.append(element('td',capability),element('td','ยังไม่ยืนยัน'),element('td','ยังไม่ยืนยัน'));
    }
    details.append(element('summary','ดูสิทธิ์รายฟังก์ชัน'),table);
    const docs = element('a','ข้อมูลจากผู้ให้บริการ');
    docs.href = url;
    const button = element('button','ทดสอบจำลอง');
    button.type = 'button';
    button.setAttribute('aria-label','ทดสอบจำลอง '+name);
    button.addEventListener('click',()=>{
      const state = simulate(name);
      status.textContent = 'สถานะ · '+state.status;
      account.textContent = 'บัญชีร้าน · '+state.account;
      checked.textContent = 'ทดสอบจำลองล่าสุด · '+date.format(new Date(state.checked));
      result.textContent = name+' ทดสอบการแสดงผลจำลองแล้ว สิทธิ์ API จริงยังไม่ได้รับการยืนยัน';
    });
    card.append(element('h3',name),status,account,checked,element('p','ต้องเตรียม · '+prerequisite),details,docs,button);
    grid.append(card);
  }
}

import {demoClient} from './supabase-demo.js';

const client = demoClient();
const login = document.querySelector('#demo-login');
const loginButton = login.querySelector('button');
const actions = document.querySelector('#demo-actions');
const saveButton = document.querySelector('#demo-save');
const logoutButton = document.querySelector('#demo-logout');
const demoResult = document.querySelector('#demo-result');
let session;

login.addEventListener('submit', async (event) => {
  event.preventDefault();
  const {email, password} = Object.fromEntries(new FormData(login));
  loginButton.disabled = true;
  try {
    session = await client.signIn(email, password);
    login.hidden = true;
    actions.hidden = false;
    demoResult.textContent = 'เข้าสู่ระบบแล้ว พร้อมบันทึกผลจำลอง';
  } catch (error) {
    demoResult.textContent = error.message;
  } finally {
    login.elements.password.value = '';
    loginButton.disabled = false;
  }
});

saveButton.addEventListener('click', async () => {
  saveButton.disabled = true;
  logoutButton.disabled = true;
  try {
    const row = await client.save(session);
    demoResult.textContent = 'บันทึกผลจำลองแล้ว · ' + row.sku + ' · ' + date.format(new Date(row.synced_at));
  } catch (error) {
    demoResult.textContent = error.message;
  } finally {
    saveButton.disabled = false;
    logoutButton.disabled = false;
  }
});

logoutButton.addEventListener('click', () => {
  session = undefined;
  actions.hidden = true;
  login.hidden = false;
  demoResult.textContent = 'ออกจากหน้าทดลองแล้ว';
});

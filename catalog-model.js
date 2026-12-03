export function availability(variant, shipping) {
  if (shipping?.preorder) return 'พรีออเดอร์';
  if (variant.stock == null || !variant.stock_verified_at) return 'ยังไม่ยืนยัน';
  return Number(variant.stock) === 0 ? 'หมด' : 'พร้อมขาย';
}

export function assess(product, platform, now = new Date()) {
  const details = product.details ?? {};
  const shipping = product.shipping ?? {};
  const variants = product.catalog_variants ?? [];
  const links = product.catalog_channel_links ?? [];
  const base = [];
  if (!product.name?.trim()) base.push('ชื่อสินค้า');
  if (!product.category?.trim()) base.push('หมวดหมู่');
  if (!details.highlights?.trim()) base.push('จุดเด่นสินค้า');
  if (!variants.length) base.push('ตัวเลือกสินค้า');
  for (const v of variants) {
    if (!v.sku?.trim()) base.push('SKU');
    if (v.price == null || !v.price_verified_at) base.push('ราคาที่ยืนยันแล้ว · ' + v.sku);
    if (v.stock == null || !v.stock_verified_at) base.push('สต๊อกที่ยืนยันแล้ว · ' + v.sku);
  }

  const listing = [...base];
  if (!(product.media ?? []).some(item => item.kind === 'cover' && item.url)) listing.push('รูปปก');
  if (!details.box?.trim()) listing.push('สิ่งที่ได้รับในกล่อง');
  if (!details.returns?.trim()) listing.push('เงื่อนไขคืนสินค้า');
  for (const [key, label] of Object.entries({weight:'น้ำหนักหลังแพ็ก',width:'ความกว้างหลังแพ็ก',length:'ความยาวหลังแพ็ก',height:'ความสูงหลังแพ็ก'})) {
    if (!(shipping[key] > 0)) listing.push(label);
  }
  if (shipping.preparation_days == null) listing.push('เวลาเตรียมสินค้า');
  const requirements = details.channel_requirements?.[platform] ?? {};
  if (!requirements.checked) listing.push('ตรวจข้อกำหนดของ ' + platform);
  if (requirements.registration && !requirements.registrationVerified) listing.push('ยืนยันเอกสารของ ' + platform);

  const previewVariants = variants.map(v => {
    const verifiedPrice = v.price != null && v.price_verified_at;
    const promotionActive = verifiedPrice && v.promotion_price != null
      && new Date(v.promotion_start) <= now && now < new Date(v.promotion_end);
    return {
      sku:v.sku, attributes:v.attributes,
      ...(verifiedPrice ? {price:v.price,currency:v.currency} : {price_status:'ต้องตรวจสอบ'}),
      ...(promotionActive ? {promotion_price:v.promotion_price,promotion_end:v.promotion_end} : {}),
      ...(v.stock_verified_at && v.stock != null ? {stock:v.stock} : {}),
      availability:availability(v,shipping),
      ...(shipping.preparation_days != null ? {preparation_days:shipping.preparation_days} : {}),
      delivery_date_status:'ต้องตรวจสอบ'
    };
  });
  const ai = {
    name:product.name, category:product.category, highlights:details.highlights,
    brand:details.brand, model:details.model, material:details.material,
    size:details.size, usage:details.usage, box:details.box, cautions:details.cautions,
    warranty:details.warranty, returns:details.returns, variants:previewVariants
  };
  return {base,listing,ai,listingPreview:{
    ...ai, platform, shipping, media:product.media ?? [],
    channel_links:links.filter(link=>link.platform===platform).map(({channel_shop,external_product,external_variant,sku,variant_id})=>
      ({channel_shop,external_product,external_variant,sku:sku ?? variants.find(v=>v.id===variant_id)?.sku}))
  }};
}

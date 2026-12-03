insert into public.platform_import_evidence
  (platform, external_shop_id, external_product_id, shop_name, sku, product_name, mode)
values
  ('Shopify','demo-shop','demo-bottle','ร้านตัวอย่าง','DEMO-BOTTLE-500','กระบอกน้ำ 500 มล.','simulation')
on conflict (platform, external_shop_id, external_product_id, external_variant_id, mode)
do update set sku = excluded.sku, product_name = excluded.product_name, synced_at = now();

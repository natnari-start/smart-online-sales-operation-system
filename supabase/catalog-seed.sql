-- Run as project administrator. No membership is created automatically.
insert into public.catalog_stores(id,name) values
  ('6fa186d6-c612-4e48-acac-f2ddbef7f03e','ร้านจำลอง Smart Sales')
on conflict(id) do nothing;

insert into public.catalog_products(id,store_id,name,category,details) values
  ('33d76aed-a14c-4907-9800-88bc3ee919c3','6fa186d6-c612-4e48-acac-f2ddbef7f03e',
   'กระบอกน้ำ 500 มล. (จำลอง)','ของใช้','{"highlights":"กระบอกน้ำขนาด 500 มล.","box":"กระบอกน้ำ 1 ใบ"}')
on conflict(id) do nothing;

insert into public.catalog_variants(
  id,store_id,product_id,sku,attributes,price,stock,price_source,stock_source,price_verified_at,stock_verified_at
) values
  ('fa369c57-ca64-4674-9ea6-f6741ad982ad','6fa186d6-c612-4e48-acac-f2ddbef7f03e',
   '33d76aed-a14c-4907-9800-88bc3ee919c3','DEMO-BOTTLE-BLUE','{"color":"ฟ้า","pack":1}',390,3,'ชุดข้อมูลจำลอง','ชุดข้อมูลจำลอง',now(),now()),
  ('fc92bf85-09b9-48df-8ad7-de52d027a193','6fa186d6-c612-4e48-acac-f2ddbef7f03e',
   '33d76aed-a14c-4907-9800-88bc3ee919c3','DEMO-BOTTLE-WHITE','{"color":"ขาว","pack":1}',420,0,'ชุดข้อมูลจำลอง','ชุดข้อมูลจำลอง',now(),now())
on conflict(id) do nothing;

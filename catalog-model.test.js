import test from 'node:test';
import assert from 'node:assert/strict';
import {assess,availability} from './catalog-model.js';

const time = new Date('2026-12-03T00:00:00Z');
const confirmed = {sku:'S',price:200,currency:'THB',price_verified_at:time,stock:0,stock_verified_at:time};
const ready = {
  name:'สินค้า',category:'ทั่วไป',
  details:{highlights:'จุดเด่น',box:'1 ชิ้น',returns:'7 วัน',
    channel_requirements:{Shopify:{checked:true,registration:false}}},
  shipping:{weight:1,width:10,length:10,height:10,preparation_days:0},
  media:[{kind:'cover',url:'https://example.com/image.jpg'}],
  catalog_variants:[confirmed]
};
test('optional video and irrelevant documents do not lower readiness',()=>{
  assert.deepEqual(assess(ready,'Shopify',time).listing,[]);
  assert.ok(assess(ready,'Shopee',time).listing.includes('ตรวจข้อกำหนดของ Shopee'));
});
test('uncertain prices and expired promotions are never advertised',()=>{
  const expired={...confirmed,promotion_price:100,promotion_start:'2026-11-01',promotion_end:'2026-12-01'};
  const draft={...confirmed,price_verified_at:null,stock_verified_at:null};
  const result=assess({...ready,catalog_variants:[expired,draft]},'Shopify',time);
  assert.equal('promotion_price' in result.ai.variants[0],false);
  assert.equal('price' in result.ai.variants[1],false);
  assert.equal('stock' in result.ai.variants[1],false);
  assert.equal(result.ai.variants[0].delivery_date_status,'ต้องตรวจสอบ');
});
test('stock and preorder are distinct',()=>{
  assert.equal(availability(confirmed,{}),'หมด');
  assert.equal(availability({...confirmed,stock_verified_at:null},{}),'ยังไม่ยืนยัน');
  assert.equal(availability(confirmed,{preorder:true}),'พรีออเดอร์');
});

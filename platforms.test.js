import test from 'node:test';
import assert from 'node:assert/strict';
import {groups,simulate} from './platforms.js';

test('four groups expose ten unique providers and HTTPS references',()=>{
  assert.equal(groups.length,4);
  const providers=groups.flatMap(([,entries])=>entries);
  assert.equal(providers.length,10);
  assert.equal(new Set(providers.map(([name])=>name)).size,10);
  for(const [,url,features,prerequisite] of providers){
    assert.equal(new URL(url).protocol,'https:');
    assert.ok(features.length && prerequisite);
  }
});

test('simulation cannot mark a provider connected',()=>{
  assert.deepEqual(simulate('Shopify',new Date('2026-12-03T00:00:00Z')),{
    status:'จำลอง',account:'ร้านตัวอย่าง · Shopify',checked:'2026-12-03T00:00:00.000Z'
  });
});

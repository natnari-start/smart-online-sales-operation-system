import test from 'node:test';
import assert from 'node:assert/strict';
import {demoClient} from './supabase-demo.js';

test('simulation uses authenticated upsert and returns evidence', async () => {
  const calls = [];
  const client = demoClient(async (url, request) => {
    calls.push({url, ...request});
    return {ok:true, json:async()=>calls.length===1
      ? {access_token:'test-token',user:{id:'test-user'}}
      : [{sku:'DEMO-BOTTLE-500',mode:'simulation'}]};
  });
  const session = await client.signIn('test@example.test','test-password');
  assert.equal((await client.save(session)).mode,'simulation');
  assert.equal(calls[1].headers.Authorization,'Bearer test-token');
  assert.equal(calls[1].headers.Prefer,'resolution=merge-duplicates,return=representation');
  assert.deepEqual(JSON.parse(calls[1].body),{user_id:'test-user'});
});

test('expired session receives actionable guidance', async () => {
  const client = demoClient(async () => ({ok:false,status:401}));
  await assert.rejects(client.save({token:'expired',userId:'test-user'}), /เซสชันหมดอายุ/);
});

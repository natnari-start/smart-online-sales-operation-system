import {project, publishableKey} from './supabase-demo.js';

export async function catalogRequest(token, path, body) {
  const response = await fetch(project + '/rest/v1/' + path, {
    method:body === undefined ? 'GET' : 'POST',
    headers:{apikey:publishableKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},
    ...(body === undefined ? {} : {body:JSON.stringify(body)})
  });
  if (!response.ok) {
    const data = await response.json().catch(()=>({}));
    if (response.status === 401) throw Error('เซสชันหมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่');
    if (response.status === 403 || data.code === '42501') throw Error('บัญชีนี้ไม่มีสิทธิ์ดำเนินการกับร้านนี้');
    if (data.code === '23505') throw Error('SKU หรือรหัสสินค้ารายช่องทางซ้ำ กรุณาตรวจรายการ');
    if (data.code === '23514' || data.code === '22P02') throw Error('ตรวจราคา สต๊อก ขนาด และช่วงโปรโมชันก่อนบันทึก');
    if (data.message?.includes('stale or inaccessible')) throw Error('สินค้าเปลี่ยนแปลงแล้วหรือไม่มีสิทธิ์ กรุณาโหลดรายการใหม่');
    if (data.message?.includes('mapping SKU')) throw Error('SKU ที่จับคู่ช่องทางต้องเป็นตัวเลือกของสินค้านี้');
    throw Error('ดำเนินการไม่สำเร็จ (' + response.status + ')');
  }
  return response.json();
}

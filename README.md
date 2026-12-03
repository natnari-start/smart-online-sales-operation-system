# smart-online-sales-operation-system
Smart Online Sales Operation System (SCOCS) – AI-powered multi-channel chat, order management, and sales automation for E-Marketplace and Social Commerce platforms (Shopee, Lazada, TikTok Shop, LINE OA, Facebook, Shopify).

## หน้าการเชื่อมต่อแพลตฟอร์ม

เปิดด้วย `python3 -m http.server 8000` แล้วเข้า http://localhost:8000
กด **ทดสอบจำลอง** เพื่อตรวจสถานะบัญชีและเวลาตรวจบนหน้าจอ
สถานะจำลองอยู่เฉพาะในรอบที่เปิดหน้า และปุ่มจำลองไม่ได้เรียก API ผู้ให้บริการ

| ช่องทาง | หลักฐานปัจจุบัน | สิ่งที่ต้องเตรียมก่อนตรวจ API |
|---|---|---|
| Shopee | จำลองหน้าจอ | แอป Open Platform และบัญชีร้านที่อนุญาต |
| Lazada | จำลองหน้าจอ | แอป Open Platform และบัญชีร้านที่อนุญาต |
| TikTok Shop | จำลองหน้าจอ | แอป Partner Center และบัญชีร้านที่อนุญาต |
| Facebook | จำลองหน้าจอ | Meta App, Facebook Page และสิทธิ์รายฟังก์ชัน |
| Instagram | จำลองหน้าจอ | Meta App, Instagram และสิทธิ์รายฟังก์ชัน |
| LINE OA | จำลองหน้าจอ | Messaging API channel และสิทธิ์บัญชี |
| Shopify | จำลองหน้าจอและนำเข้าตัวอย่างใน Supabase | ร้านที่ติดตั้งแอปและสิทธิ์ Admin API |
| BigSeller | จำลองหน้าจอ | อนุมัติบริการ API และรับเอกสารจากผู้ให้บริการ |
| ZORT | จำลองหน้าจอ | ยืนยันแพ็กเกจและขอเอกสาร API |
| Shipnity | จำลองหน้าจอ | ยืนยันแพ็กเกจและขอเอกสาร API |

รายการสิทธิ์อ่านและเขียนแสดงเป็น **ยังไม่ยืนยัน** จนกว่าจะตรวจสิทธิ์รายฟังก์ชัน
ลิงก์ผู้ให้บริการอยู่บนหน้าเว็บ ลิงก์ ZORT และ Shipnity เป็นหน้าผู้ให้บริการ
เพื่อขอเอกสารที่ใช้กับบัญชีร้าน

### หลักฐานการนำเข้าจำลอง

ใน Supabase ให้ดูตาราง `platform_import_evidence` แถวร้าน `demo-shop`
และ SKU `DEMO-BOTTLE-500` พร้อมเวลา `synced_at` และโหมด `simulation`
ทดสอบเรียก `supabase/simulate-import.sql` สองรอบแล้วได้ 1 แถว
ตารางนี้เป็นบันทึกหลักฐานการนำเข้าและจำกัดการอ่านให้ผู้ดูแลฐานข้อมูล

รัน `npm test` เพื่อตรวจจำนวนแพลตฟอร์ม ลิงก์ และสถานะจำลอง

### บันทึกผลจำลองจากหน้าเว็บ

ใช้บัญชีทดลอง Email/Password ที่ผู้ดูแลสร้างใน Supabase Auth เพื่อเข้าสู่ระบบ
แล้วกด **บันทึกผลจำลอง** ระบบบันทึก SKU ตัวอย่างใน `shopify_demo_imports`
ซ้ำได้หนึ่งแถวต่อบัญชี และผู้ใช้แต่ละคนอ่านหรือเขียนได้เฉพาะแถวของตัวเอง
สถานะยังเป็นข้อมูลจำลองโดยกำหนดจากฐานข้อมูล ไม่มีการเรียก Shopify API
หน้าเว็บใช้ publishable key และเก็บ access token ไว้ในหน่วยความจำระหว่างเปิดหน้า

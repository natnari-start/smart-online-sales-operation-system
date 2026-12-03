const market = ['สินค้า','ออเดอร์','แชท','ติดตามการจัดส่ง','คืนสินค้า','แคมเปญ'];
const social = ['ข้อความ','คอนเทนต์','Insights','สิทธิ์แอดมินและโอเปอเรเตอร์'];
const hub = ['รวมออเดอร์','ซิงก์สต๊อก','เตรียมจัดส่ง','ติดตามสถานะ'];
export const groups = [
  ['E-Marketplace',[
    ['Shopee','https://open.shopee.com/',market,'สิทธิ์แอปและการอนุญาตจากร้าน'],
    ['Lazada','https://open.lazada.com/apps/doc/doc?docId=108149&nodeId=10552',market,'สิทธิ์ Open Platform และการอนุญาตจากร้าน'],
    ['TikTok Shop','https://partner.tiktokshop.com/docv2',market,'สิทธิ์ Partner Center และการอนุญาตจากร้าน']
  ]],
  ['Social Commerce',[
    ['Facebook','https://developers.facebook.com/docs/',social,'บัญชีเพจและสิทธิ์ Meta App'],
    ['Instagram','https://developers.secure.facebook.com/documentation/business-messaging/instagram-messaging',social,'บัญชี Instagram และสิทธิ์ Meta App'],
    ['LINE OA','https://developers.line.biz/en/reference/messaging-api/',[...social,'บรอดแคสต์'],'Messaging API channel และสิทธิ์บัญชี LINE OA']
  ]],
  ['เว็บไซต์ร้านค้า',[
    ['Shopify','https://shopify.dev/docs/api/admin-graphql',['สินค้า','ออเดอร์','โปรโมชัน','ข้อมูลลูกค้า'],'การติดตั้งแอปและสิทธิ์ Admin API']
  ]],
  ['ระบบกลาง',[
    ['BigSeller','https://help.bigseller.com/en_US/detailPage/bigseller-api-integration-onboarding-guide.9406',hub,'ขออนุมัติบริการ API และเอกสารจากผู้ให้บริการ'],
    ['ZORT','https://zortout.com/',hub,'ยืนยันแพ็กเกจและขอเอกสาร API จากผู้ให้บริการ'],
    ['Shipnity','https://www.shipnity.com/',hub,'ยืนยันแพ็กเกจและขอเอกสาร API จากผู้ให้บริการ']
  ]]
];

export function simulate(name, now = new Date()) {
  return { status:'จำลอง', account:'ร้านตัวอย่าง · '+name, checked:now.toISOString() };
}

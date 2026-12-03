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

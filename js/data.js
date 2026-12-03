// ข้อมูลจำลองแทน Database: สร้างวันเวลาแบบสัมพัทธ์กับ "วันนี้" เพื่อให้ Demo ดูสมจริงเสมอ
const at = (day, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + day); d.setHours(h, m, 0, 0); return d.toISOString(); };
const soon = new Date(Date.now() + 50 * 60000).toISOString();
let _id = 0; const uid = () => 'i' + Date.now().toString(36) + (_id++);
const sub = (title, done) => ({ id: uid(), title, done });
const task = (title, pri, cat, due, o = {}) => ({ id: uid(), title, desc: '', pri, cat, due, rem: '1d', rep: 'none', subs: [], done: false, doneAt: null, ...o });

window.SEED = () => ({
  users: [{ name: 'ณัฐชัย', email: 'demo@taskmate.app', pw: 'Demo1234' }], // เดโมเท่านั้น: ระบบจริงต้องเก็บแบบ hash ที่ฝั่งเซิร์ฟเวอร์
  session: null, font: 1,
  cats: [{ id: 'c1', name: 'เรียน', color: '#2456E6' }, { id: 'c2', name: 'ทำงาน', color: '#7A3FD1' }, { id: 'c3', name: 'ส่วนตัว', color: '#1A7F4B' }],
  tasks: [
    task('ส่งรายงานโครงการ', 'high', 'c1', soon, { rem: '1h', desc: 'รวบรวมผลสำรวจและเขียนสรุปส่งอาจารย์', subs: [sub('ค้นคว้าข้อมูล', true), sub('ออกแบบแบบสอบถาม', true), sub('เขียนบทสรุป', false), sub('จัดรูปเล่ม', false)] }),
    task('ประชุมทีมรายสัปดาห์', 'mid', 'c2', at(0, 23, 0), { rep: 'weekly' }),
    task('ซื้อของเข้าบ้าน', 'low', 'c3', at(0, 23, 30)),
    task('จ่ายค่าไฟ', 'high', 'c3', at(-1, 12), { rep: 'monthly' }),
    task('เตรียมสไลด์นำเสนอ', 'mid', 'c1', at(1, 9)),
    task('อ่านหนังสือสอบ', 'mid', 'c1', at(3, 20), { subs: [sub('บทที่ 1-3', false), sub('ทำข้อสอบเก่า', false)] }),
    task('สรุปงานสัปดาห์ก่อน', 'low', 'c2', at(-1, 10), { done: true, doneAt: at(0, 8) }),
  ],
});

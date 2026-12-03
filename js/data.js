/* =========================================================
 * data.js — ข้อมูลจำลอง (Mock Data) ใช้แทน Database
 * ---------------------------------------------------------
 * - วันที่ทั้งหมดคำนวณ "เทียบกับวันนี้" เพื่อให้หน้า Dashboard
 *   มีงานวันนี้ / เกินกำหนด ให้เห็นเสมอ ไม่ว่าจะเปิดวันไหน
 * - วันเวลาเก็บเป็นสตริงเวลาท้องถิ่น "YYYY-MM-DDTHH:mm"
 * - บัญชีทดลองอยู่ใน Seed.DEMO (ใช้ทดสอบเท่านั้น)
 * ========================================================= */
const Seed = (() => {
  const pad = (n) => String(n).padStart(2, '0');

  /** แปลง Date → "YYYY-MM-DDTHH:mm" (เวลาท้องถิ่น) */
  function toLocalISO(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /** วันเวลาที่ห่างจากวันนี้ dayOffset วัน เวลา hh:mm */
  function at(dayOffset, hh, mm = 0) {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hh, mm, 0, 0);
    return toLocalISO(d);
  }

  /** บัญชีทดลอง (test fixture) */
  const DEMO = { email: 'demo@taskmate.test', password: 'Demo1234' };

  const COLORS = [
    { value: '#3B6FE0', name: 'น้ำเงิน', en: 'Blue' },
    { value: '#E39B2D', name: 'ส้ม', en: 'Orange' },
    { value: '#3E9E6A', name: 'เขียว', en: 'Green' },
    { value: '#D64545', name: 'แดง', en: 'Red' },
    { value: '#8E6BD8', name: 'ม่วง', en: 'Purple' },
    { value: '#2BB3C0', name: 'ฟ้าอมเขียว', en: 'Teal' },
  ];

  /** หมวดหมู่เริ่มต้นของผู้ใช้ใหม่ */
  function defaultCategories(userId, idPrefix = 'c') {
    return [
      { id: `${idPrefix}_study`, userId, name: 'เรียน', color: '#3B6FE0' },
      { id: `${idPrefix}_work`, userId, name: 'ทำงาน', color: '#E39B2D' },
      { id: `${idPrefix}_personal`, userId, name: 'ส่วนตัว', color: '#3E9E6A' },
    ];
  }

  function create() {
    const userId = 'u_demo';
    const now = toLocalISO(new Date());

    // ค่าเริ่มต้นของงาน แล้วเขียนทับด้วยข้อมูลแต่ละงาน
    const task = (o) => ({
      userId,
      description: '',
      due: null,
      priority: 'medium',
      categoryId: null,
      reminder: 'none',
      repeat: 'none',
      subtasks: [],
      done: false,
      completedAt: null,
      createdAt: now,
      ...o,
    });

    const tasks = [
      task({
        id: 't_report', title: 'ส่งรายงานโครงการ', priority: 'high', categoryId: 'c_study',
        description: 'รวบรวมผลสำรวจและเขียนสรุปส่งอาจารย์', due: at(0, 17), reminder: '1d',
        subtasks: [
          { id: 's1', title: 'ค้นคว้าข้อมูล', done: true },
          { id: 's2', title: 'ออกแบบแบบสอบถาม', done: true },
          { id: 's3', title: 'เขียนบทสรุป', done: false },
          { id: 's4', title: 'จัดรูปเล่ม', done: false },
        ],
      }),
      task({ id: 't_meeting', title: 'ประชุมทีมรายสัปดาห์', priority: 'medium', categoryId: 'c_work', due: at(0, 14), reminder: '1h', repeat: 'weekly' }),
      task({ id: 't_review', title: 'ทบทวนบทเรียนคณิตศาสตร์', priority: 'medium', categoryId: 'c_study', due: at(0, 21) }),
      task({ id: 't_call', title: 'โทรหาคุณแม่', priority: 'low', categoryId: null, due: at(0, 20), reminder: '15m' }),
      task({ id: 't_grocery', title: 'ซื้อของเข้าบ้าน', priority: 'low', categoryId: 'c_personal', due: at(0, 19), done: true, completedAt: at(0, 8, 30) }),
      task({ id: 't_bill', title: 'จ่ายค่าไฟ', priority: 'high', categoryId: 'c_personal', due: at(-1, 12), reminder: '1d', repeat: 'monthly' }),
      task({ id: 't_slides', title: 'เตรียมสไลด์นำเสนอ', priority: 'high', categoryId: 'c_work', due: at(1, 9), reminder: '1d' }),
      task({
        id: 't_exam', title: 'อ่านหนังสือสอบ', priority: 'medium', categoryId: 'c_study', due: at(3, 20), reminder: '1d',
        subtasks: [
          { id: 's5', title: 'บทที่ 1–3', done: true },
          { id: 's6', title: 'บทที่ 4–6', done: false },
          { id: 's7', title: 'ทำข้อสอบเก่า', done: false },
        ],
      }),
      task({ id: 't_gym', title: 'ออกกำลังกาย 30 นาที', priority: 'low', categoryId: 'c_personal', due: at(1, 6, 30), repeat: 'daily' }),
      task({ id: 't_hw', title: 'ส่งการบ้านภาษาอังกฤษ', priority: 'medium', categoryId: 'c_study', due: at(-1, 23), done: true, completedAt: at(-1, 20) }),
      task({ id: 't_ticket', title: 'จองตั๋วรถกลับบ้าน', priority: 'medium', categoryId: 'c_personal', due: null, done: true, completedAt: at(0, 7) }),
      task({ id: 't_invoice', title: 'ส่งใบแจ้งหนี้ลูกค้า', priority: 'high', categoryId: 'c_work', due: at(-2, 17), done: true, completedAt: at(-2, 15) }),
    ];

    return {
      version: 1,
      users: [{
        id: userId,
        name: 'สมใจ ใจดี',
        email: DEMO.email,
        passwordHash: null,
        _plain: DEMO.password, // จะถูก hash แล้วลบทิ้งตอนโหลดครั้งแรก (ดู store.js)
        settings: { notify: true, defaultReminder: '1d', lang: 'th', fontSize: 'md' },
        readKeys: [],
        lastBackup: null,
        createdAt: now,
      }],
      categories: defaultCategories(userId),
      tasks,
      notices: [
        { id: 'n_seed1', userId, type: 'system', taskId: 't_meeting', taskTitle: 'ประชุมทีมรายสัปดาห์', title: 'recurringCreated', createdAt: at(-1, 15) },
      ],
    };
  }

  return { create, DEMO, COLORS, defaultCategories, toLocalISO };
})();

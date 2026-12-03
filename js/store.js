/* =========================================================
 * store.js — ชั้นจัดการข้อมูล (ทำหน้าที่แทน Backend/Database)
 * ---------------------------------------------------------
 * เก็บข้อมูลทั้งหมดใน localStorage เป็นก้อน JSON เดียว
 * หน้าจอทุกหน้าเรียกผ่าน Store.xxx() เท่านั้น
 * → วันหลังเปลี่ยนเป็นเรียก API (fetch) ได้โดยแก้ไฟล์นี้ไฟล์เดียว
 *
 * กฎทางธุรกิจจาก DESIGN.md ข้อ 1.4 ถูกบังคับใช้ที่นี่:
 *  1) ผู้ใช้เห็นเฉพาะข้อมูลของตนเอง (กรองด้วย userId ทุกครั้ง)
 *  2) ความคืบหน้า = งานย่อยที่เสร็จ / ทั้งหมด
 *  3) ครบกำหนดแล้วแต่ยังไม่เสร็จ = เกินกำหนด
 *  4) งานทำซ้ำ: ทำเสร็จแล้วสร้างรอบถัดไปอัตโนมัติ
 *  5) ลบหมวดหมู่ไม่ลบงาน (งานกลายเป็น "ไม่มีหมวด")
 * ========================================================= */
const Store = (() => {
  const DB_KEY = 'taskmate:db:v1';
  const SESSION_KEY = 'taskmate:session';

  let db = load();

  function load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.warn('[Store] ข้อมูลเสียหาย สร้างข้อมูลตัวอย่างใหม่', err);
    }
    const fresh = Seed.create();
    localStorage.setItem(DB_KEY, JSON.stringify(fresh));
    return fresh;
  }

  function save() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  // เปิดหลายแท็บพร้อมกัน → ข้อมูลตรงกันเสมอ
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY && e.newValue) db = JSON.parse(e.newValue);
  });

  const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const nowISO = () => Seed.toLocalISO(new Date());

  /* ---------- รหัสผ่าน ----------
   * จำลองการ hash ด้วย SHA-256 (Web Crypto)
   * ระบบจริงต้อง hash ที่ฝั่ง Server ด้วย bcrypt/argon2 (NFR-03) */
  async function hashPassword(pw) {
    const data = new TextEncoder().encode('taskmate-demo-salt:' + pw);
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', data);
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // fallback เมื่อเบราว์เซอร์ไม่มี crypto.subtle (เช่นเปิดผ่าน http ที่ไม่ใช่ localhost)
    let h = 5381;
    for (const b of data) h = ((h << 5) + h + b) | 0;
    return 'djb2-' + (h >>> 0).toString(16);
  }

  /** hash รหัสผ่านของข้อมูล seed ที่ยังเป็นข้อความธรรมดา */
  async function migrate() {
    let changed = false;
    for (const u of db.users) {
      if (u._plain) {
        u.passwordHash = await hashPassword(u._plain);
        delete u._plain;
        changed = true;
      }
    }
    if (changed) save();
  }
  let ready = migrate();

  /* ---------- Session / Auth ---------- */
  const sessionUserId = () => localStorage.getItem(SESSION_KEY);
  const currentUser = () => db.users.find((u) => u.id === sessionUserId()) || null;
  function me() {
    const u = currentUser();
    if (!u) throw new Error('ยังไม่ได้เข้าสู่ระบบ');
    return u;
  }
  const findByEmail = (email) =>
    db.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());

  async function login(email, password) {
    await ready;
    const u = findByEmail(email);
    if (!u) return null;
    if ((await hashPassword(password)) !== u.passwordHash) return null;
    localStorage.setItem(SESSION_KEY, u.id);
    return u;
  }

  async function register({ name, email, password }) {
    await ready;
    if (findByEmail(email)) return { ok: false, error: 'emailTaken' };
    const u = {
      id: uid('u'),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: await hashPassword(password),
      settings: { notify: true, defaultReminder: '1d', lang: localStorage.getItem('taskmate:lang') || 'th', fontSize: 'md' },
      readKeys: [],
      lastBackup: null,
      createdAt: nowISO(),
    };
    db.users.push(u);
    db.categories.push(...Seed.defaultCategories(u.id, uid('c')));
    save();
    localStorage.setItem(SESSION_KEY, u.id);
    return { ok: true, user: u };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function updateSettings(patch) {
    Object.assign(me().settings, patch);
    save();
  }

  async function verifyPassword(pw) {
    return (await hashPassword(pw)) === me().passwordHash;
  }

  async function changePassword(oldPw, newPw) {
    if (!(await verifyPassword(oldPw))) return false;
    me().passwordHash = await hashPassword(newPw);
    save();
    return true;
  }

  /** ลบบัญชีและข้อมูลทั้งหมดของผู้ใช้ (NFR-07) */
  async function deleteAccount(pw) {
    if (!(await verifyPassword(pw))) return false;
    const id = me().id;
    db.users = db.users.filter((u) => u.id !== id);
    db.tasks = db.tasks.filter((t) => t.userId !== id);
    db.categories = db.categories.filter((c) => c.userId !== id);
    db.notices = db.notices.filter((n) => n.userId !== id);
    save();
    logout();
    return true;
  }

  /* ---------- ตัวช่วยกรองเฉพาะข้อมูลของผู้ใช้ปัจจุบัน ---------- */
  const mine = (arr) => arr.filter((x) => x.userId === sessionUserId());

  /* ---------- Categories (FR-03) ---------- */
  const categories = () => mine(db.categories);
  const getCategory = (id) => categories().find((c) => c.id === id) || null;

  function categoryNameTaken(name, exceptId = null) {
    const n = name.trim().toLowerCase();
    return categories().some((c) => c.id !== exceptId && c.name.toLowerCase() === n);
  }

  function addCategory(name, color) {
    const c = { id: uid('c'), userId: sessionUserId(), name: name.trim(), color };
    db.categories.push(c);
    save();
    return c;
  }

  function updateCategory(id, patch) {
    const c = getCategory(id);
    if (!c) return null;
    if (patch.name !== undefined) c.name = patch.name.trim();
    if (patch.color !== undefined) c.color = patch.color;
    save();
    return c;
  }

  function deleteCategory(id) {
    if (!getCategory(id)) return 0;
    db.categories = db.categories.filter((c) => c.id !== id);
    let moved = 0;
    for (const t of tasks()) {
      if (t.categoryId === id) { t.categoryId = null; moved++; }
    }
    save();
    return moved;
  }

  /* ---------- Tasks (FR-01, 02, 04, 05, 07, 09) ---------- */
  const tasks = () => mine(db.tasks);
  const getTask = (id) => tasks().find((t) => t.id === id) || null;

  function saveTask(data) {
    if (data.id) {
      const t = getTask(data.id);
      if (!t) return null;
      Object.assign(t, data, { userId: t.userId, id: t.id });
      save();
      return t;
    }
    const t = {
      description: '', due: null, priority: 'medium', categoryId: null,
      reminder: 'none', repeat: 'none', subtasks: [], done: false, completedAt: null,
      ...data,
      id: uid('t'),
      userId: sessionUserId(),
      createdAt: nowISO(),
    };
    t.subtasks = (t.subtasks || []).map((s) => ({ id: s.id || uid('s'), title: s.title, done: !!s.done }));
    db.tasks.push(t);
    save();
    return t;
  }

  /** ลบงาน คืนค่างานที่ลบ (เพื่อใช้ "เลิกทำ") */
  function deleteTask(id) {
    const i = db.tasks.findIndex((t) => t.id === id && t.userId === sessionUserId());
    if (i < 0) return null;
    const [removed] = db.tasks.splice(i, 1);
    save();
    return removed;
  }

  function restoreTask(task) {
    if (!task || task.userId !== sessionUserId() || getTask(task.id)) return;
    db.tasks.push(task);
    save();
  }

  /** วันครบกำหนดรอบถัดไปของงานทำซ้ำ (ข้ามรอบที่ผ่านไปแล้ว) */
  function nextDue(iso, repeat) {
    const d = new Date(iso);
    const step = () => {
      if (repeat === 'daily') d.setDate(d.getDate() + 1);
      else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
      else if (repeat === 'monthly') d.setMonth(d.getMonth() + 1);
    };
    step();
    while (d <= new Date()) step();
    return Seed.toLocalISO(d);
  }

  /**
   * ทำเครื่องหมายเสร็จ / กู้คืน (FR-05)
   * คืนค่า { task, spawned } — spawned คืองานรอบถัดไปที่สร้างอัตโนมัติ (FR-09)
   */
  function setDone(id, done) {
    const t = getTask(id);
    if (!t || t.done === done) return { task: t, spawned: null };
    t.done = done;
    t.completedAt = done ? nowISO() : null;
    let spawned = null;

    if (done && t.repeat !== 'none' && t.due) {
      spawned = {
        ...clone(t),
        id: uid('t'),
        due: nextDue(t.due, t.repeat),
        done: false,
        completedAt: null,
        createdAt: nowISO(),
        subtasks: t.subtasks.map((s) => ({ ...s, id: uid('s'), done: false })),
      };
      delete spawned.spawnedNextId;
      db.tasks.push(spawned);
      t.spawnedNextId = spawned.id;
      db.notices.push({
        id: uid('n'), userId: t.userId, type: 'system', taskId: spawned.id,
        taskTitle: spawned.title, title: 'recurringCreated', createdAt: nowISO(),
      });
    }

    // กู้คืนงานทำซ้ำ → ลบรอบถัดไปที่เพิ่งสร้าง (ถ้ายังไม่ได้ทำ) เพื่อไม่ให้ซ้ำ
    if (!done && t.spawnedNextId) {
      const n = getTask(t.spawnedNextId);
      if (n && !n.done) {
        db.tasks = db.tasks.filter((x) => x.id !== n.id);
        db.notices = db.notices.filter((x) => x.taskId !== n.id);
      }
      delete t.spawnedNextId;
    }
    save();
    return { task: t, spawned };
  }

  function setDue(id, due) {
    const t = getTask(id);
    if (!t) return null;
    t.due = due;
    save();
    return t;
  }

  function toggleSubtask(taskId, subId) {
    const s = getTask(taskId)?.subtasks.find((x) => x.id === subId);
    if (!s) return;
    s.done = !s.done;
    save();
  }

  function addSubtask(taskId, title) {
    const t = getTask(taskId);
    if (!t) return null;
    const s = { id: uid('s'), title: title.trim(), done: false };
    t.subtasks.push(s);
    save();
    return s;
  }

  function removeSubtask(taskId, subId) {
    const t = getTask(taskId);
    if (!t) return;
    t.subtasks = t.subtasks.filter((s) => s.id !== subId);
    save();
  }

  /* ---------- Notifications (FR-04) ----------
   * สร้างจากงานแบบ real-time: ใกล้ครบกำหนด (ตามเวลาแจ้งเตือนที่ตั้ง) และเกินกำหนด
   * + ประกาศจากระบบที่เก็บไว้ (เช่น สร้างงานทำซ้ำรอบใหม่) */
  const REMINDER_MS = { none: 0, '15m': 15 * 60e3, '1h': 60 * 60e3, '1d': 24 * 60 * 60e3 };

  function notifications() {
    const now = Date.now();
    const list = [];
    for (const t of tasks()) {
      if (t.done || !t.due) continue;
      const due = new Date(t.due).getTime();
      if (due < now) {
        list.push({ key: `overdue:${t.id}:${t.due}`, type: 'overdue', taskId: t.id, taskTitle: t.title, due: t.due, time: now, rank: 0 });
      } else {
        const off = REMINDER_MS[t.reminder] || 0;
        if (off && now >= due - off) {
          list.push({ key: `soon:${t.id}:${t.due}`, type: 'soon', taskId: t.id, taskTitle: t.title, due: t.due, time: now, rank: 1 });
        }
      }
    }
    for (const n of mine(db.notices)) {
      list.push({ key: `notice:${n.id}`, type: n.type, taskId: n.taskId, taskTitle: n.taskTitle, title: n.title, time: new Date(n.createdAt).getTime(), rank: 2 });
    }
    const read = new Set(me().readKeys || []);
    list.forEach((n) => { n.read = read.has(n.key); });
    return list.sort((a, b) => b.time - a.time || a.rank - b.rank);
  }

  function markRead(key) {
    const u = me();
    u.readKeys = u.readKeys || [];
    if (!u.readKeys.includes(key)) { u.readKeys.push(key); save(); }
  }

  function markAllRead() {
    const u = me();
    u.readKeys = [...new Set([...(u.readKeys || []), ...notifications().map((n) => n.key)])];
    save();
  }

  function unreadCount() {
    const u = currentUser();
    if (!u || !u.settings.notify) return 0;
    return notifications().filter((n) => !n.read).length;
  }

  /* ---------- สำรองข้อมูล / รีเซ็ต ---------- */
  function exportData() {
    const u = me();
    u.lastBackup = nowISO();
    save();
    return {
      app: 'TaskMate', exportedAt: u.lastBackup,
      user: { name: u.name, email: u.email, settings: u.settings },
      categories: categories(), tasks: tasks(), notices: mine(db.notices),
    };
  }

  async function resetDemo() {
    db = Seed.create();
    save();
    logout();
    ready = migrate();
    await ready;
  }

  return {
    get ready() { return ready; },
    // auth
    login, register, logout, currentUser, updateSettings, verifyPassword, changePassword, deleteAccount,
    // categories
    categories, getCategory, categoryNameTaken, addCategory, updateCategory, deleteCategory,
    // tasks
    tasks, getTask, saveTask, deleteTask, restoreTask, setDone, setDue, toggleSubtask, addSubtask, removeSubtask,
    // notifications
    notifications, markRead, markAllRead, unreadCount,
    // misc
    exportData, resetDemo,
  };
})();

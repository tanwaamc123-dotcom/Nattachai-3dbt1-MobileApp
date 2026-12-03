(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); // กัน XSS ทุกครั้งที่แทรกข้อความผู้ใช้
const KEY = 'taskmate-v1', PRI = { high: 'สูง', mid: 'กลาง', low: 'ต่ำ' }, ORD = { high: 0, mid: 1, low: 2 };
const REM = { none: 'ไม่แจ้งเตือน', '1h': 'ก่อน 1 ชั่วโมง', '1d': 'ก่อน 1 วัน' }, REP = { none: 'ไม่ทำซ้ำ', daily: 'ทุกวัน', weekly: 'ทุกสัปดาห์', monthly: 'ทุกเดือน' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- State + localStorage (แทน Database) ----------
let S = JSON.parse(localStorage.getItem(KEY) || 'null') || SEED();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const ui = { mode: 'login', tab: 'all', q: '', sort: 'pri', pri: '', cat: '' };

// ---------- Helpers ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = i => { const d = new Date(i); return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const cat = id => S.cats.find(c => c.id === id);
const late = t => !t.done && t.due && new Date(t.due) < new Date();
const isToday = t => t.due && ymd(new Date(t.due)) === ymd(new Date());
const weekStart = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); d.setHours(0, 0, 0, 0); return d; };
const getT = id => S.tasks.find(t => t.id === id);
let tt; const toast = (m, undo) => { const t = $('#toast'); t.innerHTML = esc(m) + (undo ? ' <button data-act="undo">เลิกทำ</button>' : ''); t.hidden = false; toast.undo = undo; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 5000); };
const ask = (msg, ok, label = 'ลบ') => { const d = $('#dlg'); d.innerHTML = `<form method="dialog"><p>${msg}</p><div class="row"><button value="x" class="btn ghost">ยกเลิก</button><button value="ok" class="btn danger">${label}</button></div></form>`; d.returnValue = ''; d.onclose = () => d.returnValue === 'ok' && ok(); d.showModal(); };

// ---------- Business logic ----------
function toggleDone(t) {
  t.done = !t.done; t.doneAt = t.done ? new Date().toISOString() : null; // กู้คืนได้ (กฎข้อ 6)
  if (t.done && t.rep !== 'none' && t.due) { // งานทำซ้ำ: สร้างรอบถัดไปอัตโนมัติ (กฎข้อ 4)
    const d = new Date(t.due); t.rep === 'daily' ? d.setDate(d.getDate() + 1) : t.rep === 'weekly' ? d.setDate(d.getDate() + 7) : d.setMonth(d.getMonth() + 1);
    S.tasks.push({ ...t, id: uid(), due: d.toISOString(), done: false, doneAt: null, subs: t.subs.map(s => ({ ...s, id: uid(), done: false })) });
    toast('เสร็จแล้ว และสร้างงานรอบถัดไปให้แล้ว');
  } else toast(t.done ? 'ทำเครื่องหมายว่าเสร็จแล้ว' : 'กู้คืนเป็นงานค้างแล้ว');
  save();
}
const progress = t => t.subs.length ? Math.round(100 * t.subs.filter(s => s.done).length / t.subs.length) : 0;
function notifs() { // สร้างแจ้งเตือนจากงานจริง ไม่ต้องเก็บแยก
  const now = Date.now(), out = [];
  S.tasks.filter(t => !t.done && t.due && t.rem !== 'none').forEach(t => {
    const due = new Date(t.due), left = due - now, win = t.rem === '1h' ? 3600e3 : 86400e3;
    if (left < 0) out.push({ t, kind: 'late', at: due, text: 'เกินกำหนด' });
    else if (left <= win) out.push({ t, kind: 'soon', at: new Date(due - win), text: 'ใกล้ครบกำหนดใน ' + (left < 3600e3 ? Math.ceil(left / 60e3) + ' นาที' : Math.ceil(left / 3600e3) + ' ชั่วโมง') });
  });
  return out.sort((a, b) => b.at - a.at);
}

// ---------- Views ----------
const card = t => { const c = cat(t.cat), n = t.subs.filter(s => s.done).length;
  return `<li class="task p-${t.pri}${t.done ? ' done' : ''}${late(t) ? ' late' : ''}"><button class="chk" data-m="${t.done ? '✓' : ''}" data-act="toggle" data-id="${t.id}" aria-label="${t.done ? 'กู้คืนงาน' : 'ทำเครื่องหมายว่าเสร็จ'}: ${esc(t.title)}"></button>
  <a href="#/t/${t.id}"><b>${esc(t.title)}</b><small>${t.due ? (late(t) ? 'เกินกำหนด ' : '') + fmt(t.due) : 'ไม่มีกำหนด'}${t.subs.length ? ` | งานย่อย ${n}/${t.subs.length}` : ''}${t.rep !== 'none' ? ' | ทำซ้ำ' : ''}</small>
  <span class="tags"><i class="p-${t.pri}">${PRI[t.pri]}</i>${c ? `<i>${esc(c.name)}</i>` : ''}</span></a></li>`; };
const empty = (m, cta) => `<div class="empty"><p>${m}</p>${cta ? '<a class="btn" href="#/edit/new">เพิ่มงานแรก</a>' : ''}</div>`;

const V = {
  login() { const reg = ui.mode === 'reg';
    return `<h1>TaskMate</h1><p class="muted">จัดการงานของคุณให้เป็นระเบียบ</p>
    <div class="tabsw"><button data-act="mode" data-v="login" aria-pressed="${!reg}">เข้าสู่ระบบ</button><button data-act="mode" data-v="reg" aria-pressed="${reg}">สมัครสมาชิก</button></div>
    <form data-form="auth" novalidate>
      ${reg ? `<label for="name">ชื่อที่ใช้แสดง</label><input id="name" name="name" autocomplete="name"><span class="err" data-e="name"></span>` : ''}
      <label for="email">อีเมล</label><input id="email" name="email" type="email" placeholder="name@email.com" autocomplete="email"><span class="err" data-e="email"></span>
      <label for="pw">รหัสผ่าน</label><div class="pw"><input id="pw" name="pw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}"><button type="button" data-act="showpw">แสดง</button></div><span class="err" data-e="pw"></span>
      ${reg ? `<label for="pw2">ยืนยันรหัสผ่าน</label><input id="pw2" name="pw2" type="password"><span class="err" data-e="pw2"></span>` : '<p><button type="button" class="btn ghost" data-act="forgot">ลืมรหัสผ่าน?</button></p>'}
      <button class="btn block">${reg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button></form>
    <p class="muted" style="text-align:center">🔒 เชื่อมต่อแบบเข้ารหัส (HTTPS)</p>
    <p class="card"><b>บัญชีทดลอง</b><br>demo@taskmate.app / Demo1234 <button class="btn ghost" data-act="demo">กรอกให้อัตโนมัติ</button></p>`; },

  home() { const T = S.tasks, today = T.filter(isToday), done = today.filter(t => t.done).length, od = T.filter(late), wk = T.filter(t => t.done && t.doneAt && new Date(t.doneAt) >= weekStart()).length, u = me();
    return `<h1>สวัสดี, ${esc(u.name)}</h1><p class="muted">${new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</p>
    <div class="stats"><div class="card"><b>${today.length}</b><small>งานวันนี้</small></div><div class="card od"><b>${od.length}</b><small>เกินกำหนด</small></div><div class="card"><b>${wk}</b><small>เสร็จสัปดาห์นี้</small></div></div>
    <p><b>ความคืบหน้าวันนี้ ${today.length ? Math.round(100 * done / today.length) : 0}%</b></p>
    <div class="prog" role="img" aria-label="เสร็จ ${done} จาก ${today.length} งาน">${today.map((t, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</div>
    <h2>งานวันนี้ <a href="#/tasks" class="muted" style="float:right;font-weight:400">ดูทั้งหมด</a></h2>
    ${today.length ? `<ul class="list">${today.map(card).join('')}</ul>` : empty('วันนี้ยังไม่มีงาน เพิ่มงานที่ต้องทำได้เลย', 1)}
    ${od.length ? `<h2 class="red">เกินกำหนด</h2><ul class="list">${od.map(card).join('')}</ul>` : ''}`; },

  tasks() { return `<h1>งานทั้งหมด</h1>
    <input type="search" id="q" placeholder="ค้นหางาน..." aria-label="ค้นหางาน" value="${esc(ui.q)}">
    <div class="row" style="margin-top:8px"><select id="fpri" aria-label="กรองตามความสำคัญ"><option value="">ทุกความสำคัญ</option>${Object.entries(PRI).map(([k, v]) => `<option value="${k}" ${ui.pri === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <select id="fcat" aria-label="กรองตามหมวดหมู่"><option value="">ทุกหมวดหมู่</option>${S.cats.map(c => `<option value="${c.id}" ${ui.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <select id="sort" aria-label="เรียงตาม"><option value="pri" ${ui.sort === 'pri' ? 'selected' : ''}>เรียง: ความสำคัญ</option><option value="due" ${ui.sort === 'due' ? 'selected' : ''}>เรียง: วันที่</option></select></div>
    <div class="tabs">${[['all', 'ทั้งหมด'], ['today', 'วันนี้'], ['week', 'สัปดาห์นี้'], ['done', 'เสร็จแล้ว']].map(([k, v]) => `<button data-act="tab" data-v="${k}" aria-pressed="${ui.tab === k}">${v}</button>`).join('')}</div>
    <div id="list" aria-live="polite">${listHtml()}</div>`; },

  edit(id) { const t = id === 'new' ? null : getT(id); if (id !== 'new' && !t) return V.nf();
    const d = t?.due ? new Date(t.due) : (() => { const x = new Date(); x.getHours() < 17 ? x.setHours(17, 0) : (x.setDate(x.getDate() + 1), x.setHours(9, 0)); return x; })();
    const v = t || { title: '', desc: '', pri: 'mid', cat: S.cats[0]?.id, rem: '1d', rep: 'none', subs: [] };
    const sel = (n, o, cur) => `<select id="${n}" name="${n}">${Object.entries(o).map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const row = s => `<div class="sub-row" data-done="${s?.done ? 1 : 0}"><input aria-label="ชื่องานย่อย" value="${esc(s?.title || '')}" maxlength="80"><button type="button" class="btn ghost" data-act="subdel" aria-label="ลบงานย่อย">✕</button></div>`;
    return `<p><a href="#/${t ? 't/' + t.id : 'tasks'}">‹ ย้อนกลับ</a></p><h1>${t ? 'แก้ไขงาน' : 'เพิ่มงานใหม่'}</h1>
    <form data-form="task" data-id="${id}" novalidate>
      <label for="title">ชื่องาน *</label><input id="title" name="title" value="${esc(v.title)}" placeholder="เช่น ส่งรายงาน" maxlength="120" autofocus><span class="err" data-e="title"></span>
      <label for="desc">รายละเอียด</label><textarea id="desc" name="desc" rows="2" maxlength="500">${esc(v.desc)}</textarea>
      <div class="row"><div><label for="date">วันที่ครบกำหนด</label><input id="date" name="date" type="date" value="${t && !t.due ? '' : ymd(d)}"></div><div><label for="time">เวลา</label><input id="time" name="time" type="time" value="${t && !t.due ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes())}"></div></div><span class="err" data-e="date"></span>
      <label>ความสำคัญ</label><div class="seg-pick">${Object.entries(PRI).map(([k, l]) => `<label><input type="radio" name="pri" value="${k}" ${v.pri === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <label for="cat">หมวดหมู่</label><select id="cat" name="cat"><option value="">ไม่มีหมวด</option>${S.cats.map(c => `<option value="${c.id}" ${v.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <label for="rem">แจ้งเตือน</label>${sel('rem', REM, v.rem)}<label for="rep">ทำซ้ำ</label>${sel('rep', REP, v.rep)}
      <label>งานย่อย</label><div id="subs">${v.subs.map(row).join('')}</div><button type="button" class="btn ghost" data-act="subadd">+ เพิ่มงานย่อย</button>
      <button class="btn block">บันทึกงาน</button></form>
    <template id="subtpl">${row()}</template>`; },

  t(id) { const t = getT(id); if (!t) return V.nf(); const c = cat(t.cat), p = progress(t);
    return `<p><a href="#/tasks">‹ ย้อนกลับ</a> <a href="#/edit/${t.id}" class="btn ghost" style="float:right">แก้ไข</a></p>
    <h1 style="${t.done ? 'text-decoration:line-through' : ''}">${esc(t.title)}</h1>
    <p class="tags"><i class="p-${t.pri}">ความสำคัญ${PRI[t.pri]}</i>${c ? `<i>${esc(c.name)}</i>` : ''}</p>
    <dl class="kv"><dt>กำหนดส่ง</dt><dd>${t.due ? fmt(t.due) : 'ไม่มีกำหนด'}</dd><dt>แจ้งเตือน</dt><dd>${REM[t.rem]}</dd><dt>ทำซ้ำ</dt><dd>${REP[t.rep]}</dd><dt>รายละเอียด</dt><dd>${esc(t.desc) || '-'}</dd></dl>
    ${t.subs.length ? `<h2>งานย่อย (${t.subs.filter(s => s.done).length}/${t.subs.length}) ${p}%</h2><div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>
    <ul class="list" style="margin-top:8px">${t.subs.map((s, i) => `<li class="task ${s.done ? 'done' : ''}"><button class="chk" data-m="${s.done ? '✓' : ''}" data-act="sub" data-id="${t.id}" data-i="${i}" aria-label="${esc(s.title)}"></button><a style="pointer-events:none"><b>${esc(s.title)}</b></a></li>`).join('')}</ul>` : ''}
    <button class="btn block" data-act="toggle" data-id="${t.id}">${t.done ? 'กู้คืนเป็นงานค้าง' : 'ทำเครื่องหมายว่าเสร็จ'}</button>
    <button class="btn danger block" data-act="del" data-id="${t.id}">ลบงาน</button>`; },

  notif() { const L = notifs();
    return `<h1>แจ้งเตือน</h1>${L.length ? L.map(n => `<div class="card n" style="margin-bottom:8px"><span class="dot" style="background:${n.kind === 'late' ? 'var(--high)' : 'var(--mid)'}"></span><div><b>${n.text}</b><br>${esc(n.t.title)} | ${fmt(n.t.due)}<div class="acts"><a class="btn ghost" href="#/t/${n.t.id}">ดูงาน</a><button class="btn ghost" data-act="toggle" data-id="${n.t.id}">เสร็จแล้ว</button></div></div></div>`).join('') : empty('ยังไม่มีแจ้งเตือน งานที่ใกล้ครบกำหนดจะแสดงที่นี่')}`; },

  settings() { const u = me();
    return `<h1>ตั้งค่า</h1><div class="card"><b>${esc(u.name)}</b><br><span class="muted">${esc(u.email)}</span></div>
    <label for="fs">ขนาดตัวอักษร</label><select id="fs"><option value="0.9" ${S.font == .9 ? 'selected' : ''}>เล็ก</option><option value="1" ${S.font == 1 ? 'selected' : ''}>กลาง</option><option value="1.2" ${S.font == 1.2 ? 'selected' : ''}>ใหญ่</option></select>
    <p class="sec">ข้อมูลจำลอง</p><button class="btn ghost block" data-act="backup">สำรองข้อมูล (ดาวน์โหลด JSON)</button><button class="btn ghost block" data-act="reset">รีเซ็ตข้อมูลจำลอง</button>
    <p class="sec">บัญชี</p><button class="btn ghost block" data-act="logout">ออกจากระบบ</button><button class="btn danger block" data-act="delacct">ลบบัญชีและข้อมูลทั้งหมด</button>`; },
  nf() { return empty('ไม่พบหน้าที่ต้องการ') + '<p style="text-align:center"><a class="btn" href="#/home">กลับหน้าหลัก</a></p>'; },
};

function listHtml() { // ค้นหา + กรอง + เรียง (FR-02, FR-06)
  const q = ui.q.trim().toLowerCase(), ws = weekStart(), we = new Date(ws); we.setDate(we.getDate() + 7);
  let L = S.tasks.filter(t => (!q || (t.title + t.desc).toLowerCase().includes(q)) && (!ui.pri || t.pri === ui.pri) && (!ui.cat || t.cat === ui.cat) &&
    (ui.tab === 'all' || (ui.tab === 'done' ? t.done : ui.tab === 'today' ? isToday(t) : t.due && new Date(t.due) >= ws && new Date(t.due) < we)));
  L.sort((a, b) => a.done - b.done || (ui.sort === 'pri' ? ORD[a.pri] - ORD[b.pri] : 0) || (a.due || '9').localeCompare(b.due || '9'));
  return L.length ? `<ul class="list">${L.map(card).join('')}</ul>` : empty(S.tasks.length ? 'ไม่พบงานตามเงื่อนไข ลองล้างตัวกรองหรือเปลี่ยนคำค้นหา' : 'ยังไม่มีงาน เริ่มจากเพิ่มงานแรกของคุณ', !S.tasks.length);
}

// ---------- Router ----------
function render() {
  const [p = 'home', a] = location.hash.slice(2).split('/');
  if (!S.session && p !== 'login') return location.replace('#/login');
  if (S.session && p === 'login') return location.replace('#/home');
  $('#view').innerHTML = (V[p] || V.nf)(a);
  document.body.dataset.auth = !!S.session;
  document.body.toggleAttribute('data-nofab', !['home', 'tasks'].includes(p));
  const key = { t: 'tasks', edit: 'tasks' }[p] || p;
  $$('#nav a').forEach(l => l.toggleAttribute('aria-current', l.hash === '#/' + key));
  const b = $('#badge'), n = S.session ? notifs().length : 0; b.hidden = !n; b.textContent = n;
  document.documentElement.style.setProperty('--fs', S.font); window.scrollTo(0, 0);
}
addEventListener('hashchange', render);
addEventListener('online', () => $('#offline').hidden = true); addEventListener('offline', () => $('#offline').hidden = false);

// ---------- Validation ----------
const showErrs = (f, errs) => { $$('[data-e]', f).forEach(s => { const m = errs[s.dataset.e]; s.textContent = m || ''; const i = $('[name=' + s.dataset.e + ']', f); if (i) { i.setAttribute('aria-invalid', !!m); m ? i.setAttribute('aria-describedby', 'e-' + i.name) : i.removeAttribute('aria-describedby'); s.id = 'e-' + s.dataset.e; s.setAttribute('role', 'alert'); } });
  const first = Object.keys(errs)[0]; if (first) $('[name=' + first + ']', f)?.focus(); return !first; };

document.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.form; if (!kind) return; e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), er = {};
  if (kind === 'auth') {
    const reg = ui.mode === 'reg', em = (v.email || '').trim().toLowerCase();
    if (reg && !(v.name || '').trim()) er.name = 'กรุณาใส่ชื่อที่ใช้แสดง';
    if (!em) er.email = 'กรุณาใส่อีเมล'; else if (!EMAIL.test(em)) er.email = 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@email.com';
    if (!v.pw) er.pw = 'กรุณาใส่รหัสผ่าน'; else if (reg && !(v.pw.length >= 8 && /\d/.test(v.pw) && /[a-zA-Z]/.test(v.pw))) er.pw = 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว และมีทั้งตัวอักษรและตัวเลข';
    if (reg && v.pw !== v.pw2) er.pw2 = 'รหัสผ่านไม่ตรงกัน';
    if (!Object.keys(er).length) {
      if (reg) { if (S.users.some(u => u.email === em)) er.email = 'อีเมลนี้ถูกใช้แล้ว'; else S.users.push({ name: v.name.trim(), email: em, pw: v.pw }); }
      else if (!S.users.some(u => u.email === em && u.pw === v.pw)) er.pw = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    }
    if (!showErrs(f, er)) return;
    S.session = em; save(); location.hash = '#/home'; return;
  }
  if (kind === 'task') {
    const id = f.dataset.id; v.title = v.title.trim();
    if (!v.title) er.title = 'กรุณาใส่ชื่องาน'; else if (v.title.length > 100) er.title = 'ชื่องานต้องไม่เกิน 100 ตัวอักษร';
    if (v.time && !v.date) er.date = 'กรุณาเลือกวันที่ เมื่อกำหนดเวลา';
    else if (!v.date && (v.rem !== 'none' || v.rep !== 'none')) er.date = 'ต้องมีวันที่ครบกำหนด จึงจะแจ้งเตือนหรือทำซ้ำได้ (หรือเลือก "ไม่แจ้งเตือน/ไม่ทำซ้ำ")';
    const due = v.date ? new Date(v.date + 'T' + (v.time || '23:59')) : null;
    if (due && id === 'new' && due < new Date()) er.date = 'วันที่ครบกำหนดต้องไม่เป็นอดีต';
    if (!showErrs(f, er)) return;
    const subs = $$('.sub-row', f).map(r => ({ id: uid(), title: $('input', r).value.trim(), done: r.dataset.done === '1' })).filter(s => s.title);
    const data = { title: v.title, desc: v.desc.trim(), pri: v.pri, cat: v.cat || null, due: due ? due.toISOString() : null, rem: v.rem, rep: v.rep, subs };
    if (id === 'new') { S.tasks.push({ id: uid(), done: false, doneAt: null, ...data }); toast('บันทึกแล้ว'); location.hash = '#/tasks'; } else { Object.assign(getT(id), data); toast('บันทึกแล้ว'); location.hash = '#/t/' + id; }
    save();
  }
});

// ---------- Events (event delegation ด้วย data-act) ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const { act, id, v } = b.dataset;
  if (act === 'toggle') { toggleDone(getT(id)); render(); }
  else if (act === 'sub') { const s = getT(id).subs[b.dataset.i]; s.done = !s.done; save(); render(); }
  else if (act === 'tab') { ui.tab = v; render(); }
  else if (act === 'mode') { ui.mode = v; render(); }
  else if (act === 'showpw') { const i = $('#pw'); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? 'แสดง' : 'ซ่อน'; }
  else if (act === 'demo') { $('#email').value = 'demo@taskmate.app'; $('#pw').value = 'Demo1234'; }
  else if (act === 'forgot') { const d = $('#dlg'); d.innerHTML = '<form method="dialog"><p><b>ลืมรหัสผ่าน</b></p><p>ฟังก์ชันรีเซ็ตรหัสผ่านจะเปิดใช้ในเวอร์ชันถัดไป (ตาม Design.md ข้อ G-3)</p><button class="btn block">ตกลง</button></form>'; d.onclose = null; d.showModal(); }
  else if (act === 'subadd') { $('#subs').append($('#subtpl').content.cloneNode(true)); $('#subs .sub-row:last-child input').focus(); }
  else if (act === 'subdel') b.closest('.sub-row').remove();
  else if (act === 'del') ask('ลบงานนี้ใช่หรือไม่?', () => { const t = getT(id), i = S.tasks.indexOf(t); S.tasks.splice(i, 1); save(); location.hash = '#/tasks'; toast('ลบแล้ว', () => { S.tasks.splice(i, 0, t); save(); render(); }); });
  else if (act === 'undo') { toast.undo?.(); $('#toast').hidden = true; }
  else if (act === 'backup') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); a.download = 'taskmate-backup.json'; a.click(); toast('สำรองข้อมูลแล้ว'); }
  else if (act === 'reset') ask('รีเซ็ตเป็นข้อมูลจำลองชุดเดิม?', () => { const s = S.session; S = SEED(); S.session = s; save(); render(); toast('รีเซ็ตแล้ว'); }, 'รีเซ็ต');
  else if (act === 'logout') { S.session = null; save(); location.hash = '#/login'; }
  else if (act === 'delacct') ask('ลบบัญชีและข้อมูลทั้งหมดถาวร ใช่หรือไม่?', () => { localStorage.removeItem(KEY); S = SEED(); location.hash = '#/login'; render(); }, 'ลบทั้งหมด');
});
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#list').innerHTML = listHtml(); } });
document.addEventListener('change', e => {
  const m = { fpri: 'pri', fcat: 'cat', sort: 'sort' }[e.target.id];
  if (m) { ui[m] = e.target.value; $('#list').innerHTML = listHtml(); }
  if (e.target.id === 'fs') { S.font = +e.target.value; save(); render(); }
});

render();
})();

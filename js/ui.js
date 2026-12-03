/* =========================================================
 * ui.js — ส่วนประกอบ UI ที่ใช้ร่วมกันทุกหน้า
 *  - ไอคอน, จัดรูปแบบวันที่, การ์ดงาน
 *  - Navigation (เมนูล่าง/แถบข้าง), Auth guard
 *  - Toast, Dialog ยืนยัน, แถบออฟไลน์, ท่าทางปัด (swipe)
 * ========================================================= */
const UI = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /** ป้องกัน XSS: escape ข้อความที่ผู้ใช้พิมพ์ก่อนใส่ลง innerHTML ทุกครั้ง */
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- ไอคอน SVG (ไม่ต้องโหลดไฟล์ภายนอก) ---------- */
  const P = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
    wifiOff: '<path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 11 5M12 20h.01"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  };
  const icon = (name, size = 22) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  /* ---------- ป้ายข้อความ ---------- */
  const prioLabel = (p) => t('prio.' + p, { high: 'สูง', medium: 'กลาง', low: 'ต่ำ' }[p]);
  const reminderLabel = (r) => t('rem.' + r, { none: 'ไม่แจ้งเตือน', '15m': 'ก่อน 15 นาที', '1h': 'ก่อน 1 ชั่วโมง', '1d': 'ก่อน 1 วัน' }[r]);
  const repeatLabel = (r) => t('rep.' + r, { none: 'ไม่ทำซ้ำ', daily: 'ทุกวัน', weekly: 'ทุกสัปดาห์', monthly: 'ทุกเดือน' }[r]);

  /* ---------- วันที่และเวลา ---------- */
  const locale = () => (currentLang() === 'en' ? 'en-GB' : 'th-TH');
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const dayDiff = (d) => Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
  const fmtTime = (d) => d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
  const fmtShortDate = (d) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  const fmtLongDate = (d) => d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  function relDay(d) {
    const diff = dayDiff(d);
    if (diff === 0) return t('day.today', 'วันนี้');
    if (diff === -1) return t('day.yesterday', 'เมื่อวาน');
    if (diff === 1) return t('day.tomorrow', 'พรุ่งนี้');
    return fmtShortDate(d);
  }

  /** "วันนี้ 17:00", "4 ธ.ค. 09:00" */
  function fmtDue(iso) {
    if (!iso) return t('due.none', 'ไม่มีกำหนด');
    const d = new Date(iso);
    return `${relDay(d)} ${fmtTime(d)}`;
  }

  /** "3 ธ.ค. 2569 17:00" */
  function fmtFullDue(iso) {
    if (!iso) return t('due.none', 'ไม่มีกำหนด');
    const d = new Date(iso);
    return `${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })} ${fmtTime(d)}`;
  }

  /** "ใน 45 นาที" / "ใน 3 ชั่วโมง" / "ใน 2 วัน" */
  function fmtRelative(iso) {
    const mins = Math.max(0, Math.round((new Date(iso) - Date.now()) / 60000));
    const en = currentLang() === 'en';
    if (mins < 60) return en ? `in ${mins} min` : `ใน ${mins} นาที`;
    const h = Math.round(mins / 60);
    if (h < 24) return en ? `in ${h} h` : `ใน ${h} ชั่วโมง`;
    const d = Math.round(h / 24);
    return en ? `in ${d} days` : `ใน ${d} วัน`;
  }

  const isOverdue = (task) => !task.done && !!task.due && new Date(task.due) < new Date();
  const isToday = (task) => !!task.due && dayDiff(new Date(task.due)) === 0;
  const isPastDay = (task) => !!task.due && dayDiff(new Date(task.due)) < 0;

  /** จันทร์ 00:00 ของสัปดาห์นี้ */
  function startOfWeek() {
    const d = startOfDay(new Date());
    const day = (d.getDay() + 6) % 7; // จันทร์ = 0
    d.setDate(d.getDate() - day);
    return d;
  }
  function inThisWeek(iso) {
    if (!iso) return false;
    const s = startOfWeek();
    const e = new Date(s); e.setDate(e.getDate() + 7);
    const d = new Date(iso);
    return d >= s && d < e;
  }

  const progressOf = (task) => {
    const n = task.subtasks.length;
    const d = task.subtasks.filter((s) => s.done).length;
    return { d, n, pct: n ? Math.round((d / n) * 100) : 0 };
  };

  /* ---------- การ์ดงาน (ใช้ใน หน้าหลัก และ งานทั้งหมด) ---------- */
  function catMap() {
    return Object.fromEntries(Store.categories().map((c) => [c.id, c]));
  }

  function taskCard(task, cats = catMap(), { swipe = false } = {}) {
    const cat = cats[task.categoryId];
    const { d, n } = progressOf(task);
    const late = isOverdue(task);
    const meta = [
      `<span class="${late ? 'text-danger' : ''}">${esc(fmtDue(task.due))}${late && isToday(task) ? ' · ' + t('tasks.lateToday', 'เลยเวลาแล้ว') : ''}</span>`,
      n ? `<span>${t('tasks.subtasks', 'งานย่อย {d}/{n}', { d, n })}</span>` : '',
      task.repeat !== 'none' ? `<span class="meta-repeat">${icon('repeat', 14)} ${esc(repeatLabel(task.repeat))}</span>` : '',
    ].filter(Boolean).join('<span class="sep" aria-hidden="true">|</span>');

    const card = `
      <article class="task-card prio-${task.priority}${task.done ? ' is-done' : ''}" data-id="${task.id}">
        <label class="check">
          <input type="checkbox" data-action="toggle" ${task.done ? 'checked' : ''}
            aria-label="${esc(t('detail.markDone', 'ทำเครื่องหมายว่าเสร็จ'))}: ${esc(task.title)}">
          <span class="check-box" aria-hidden="true">${icon('check', 16)}</span>
        </label>
        <a class="task-main" href="task-detail.html?id=${encodeURIComponent(task.id)}" draggable="false">
          <span class="task-title">${esc(task.title)}</span>
          <span class="task-meta">${meta}</span>
        </a>
        <span class="task-tags">
          ${cat ? `<span class="chip chip-cat" style="--c:${esc(cat.color)}">${esc(cat.name)}</span>` : ''}
          <span class="prio-badge prio-badge-${task.priority}">${esc(prioLabel(task.priority))}</span>
        </span>
      </article>`;

    if (!swipe) return `<li>${card}</li>`;
    return `
      <li class="swipe-item">
        <div class="swipe-bg" aria-hidden="true">
          <span class="swipe-bg-done">${icon('check', 20)} ${esc(t('notif.done', 'เสร็จแล้ว'))}</span>
          <span class="swipe-bg-del">${esc(t('common.delete', 'ลบ'))} ${icon('trash', 20)}</span>
        </div>
        ${card}
      </li>`;
  }

  function emptyState(title, hint = '', iconName = 'inbox') {
    return `<li class="empty-state">${icon(iconName, 40)}<p class="empty-title">${esc(title)}</p>${hint ? `<p class="empty-hint">${hint}</p>` : ''}</li>`;
  }

  /* ---------- Auth guard และการตั้งค่าการแสดงผล ---------- */
  function applyPrefs(user) {
    document.documentElement.dataset.font = user?.settings.fontSize || 'md';
    applyI18n();
  }

  /** เรียกต้นหน้าที่ต้องล็อกอิน: ถ้ายังไม่ล็อกอิน → กลับไปหน้าเข้าสู่ระบบ (US-06) */
  function requireAuth() {
    const user = Store.currentUser();
    if (!user) {
      location.replace('index.html');
      return null;
    }
    applyPrefs(user);
    initOffline();
    return user;
  }

  /* ---------- Navigation: เมนูล่าง (มือถือ) / แถบข้าง (เดสก์ท็อป) ---------- */
  const NAV = [
    { id: 'dashboard', href: 'dashboard.html', icon: 'home', key: 'nav.home', th: 'หน้าหลัก' },
    { id: 'tasks', href: 'tasks.html', icon: 'list', key: 'nav.tasks', th: 'งานทั้งหมด' },
    { id: 'notifications', href: 'notifications.html', icon: 'bell', key: 'nav.notifications', th: 'แจ้งเตือน' },
    { id: 'settings', href: 'settings.html', icon: 'gear', key: 'nav.settings', th: 'ตั้งค่า' },
  ];

  function renderNav(active) {
    const nav = $('#app-nav');
    if (!nav) return;
    const unread = Store.unreadCount();
    nav.setAttribute('aria-label', 'เมนูหลัก');
    nav.innerHTML = `
      <a class="nav-brand" href="dashboard.html"><span class="logo-sm">${icon('check', 18)}</span>TaskMate</a>
      ${NAV.map((n) => `
        <a class="nav-item${n.id === active ? ' active' : ''}" href="${n.href}" ${n.id === active ? 'aria-current="page"' : ''}>
          <span class="nav-icon">${icon(n.icon, 24)}${n.id === 'notifications' && unread ? `<span class="nav-badge" aria-label="${unread} ยังไม่อ่าน">${unread > 9 ? '9+' : unread}</span>` : ''}</span>
          <span class="nav-label">${esc(t(n.key, n.th))}</span>
        </a>`).join('')}`;
  }

  /** ปุ่มย้อนกลับ: ถ้ามาจากหน้าในแอปให้ history.back() ไม่งั้นไปหน้า fallback */
  function goBack(fallback = 'dashboard.html') {
    const ref = document.referrer ? new URL(document.referrer) : null;
    const fromApp = ref && ref.origin === location.origin && !ref.pathname.endsWith('task-form.html');
    if (fromApp && history.length > 1) history.back();
    else location.href = fallback;
  }

  function bindBackButtons(fallback) {
    $$('[data-back]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); goBack(b.dataset.back || fallback); }));
  }

  /* ---------- Toast (ข้อความแจ้งสั้น ๆ + ปุ่มเลิกทำ) ---------- */
  let toastTimer;
  function toast(message, { actionLabel, onAction, duration = 4000, type = 'info' } = {}) {
    let host = $('#toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.className = 'toast-host';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    clearTimeout(toastTimer);
    host.innerHTML = `<div class="toast toast-${type}"><span>${esc(message)}</span>${actionLabel ? `<button type="button" class="toast-action">${esc(actionLabel)}</button>` : ''}</div>`;
    const btn = $('.toast-action', host);
    if (btn) btn.addEventListener('click', () => { host.innerHTML = ''; onAction?.(); });
    toastTimer = setTimeout(() => { host.innerHTML = ''; }, actionLabel ? Math.max(duration, 6000) : duration);
  }

  /** ส่งข้อความข้ามหน้า (เช่น บันทึกแล้ว → ไปหน้ารายการแล้วค่อยแสดง) */
  const FLASH_KEY = 'taskmate:flash';
  const setFlash = (data) => sessionStorage.setItem(FLASH_KEY, JSON.stringify(data));
  function showFlash(rerender) {
    const raw = sessionStorage.getItem(FLASH_KEY);
    if (!raw) return;
    sessionStorage.removeItem(FLASH_KEY);
    const f = JSON.parse(raw);
    if (f.deletedTask) {
      toast(f.message, {
        actionLabel: t('common.undo', 'เลิกทำ'),
        onAction: () => { Store.restoreTask(f.deletedTask); rerender?.(); },
      });
    } else {
      toast(f.message, { type: f.type || 'success' });
    }
  }

  /* ---------- Dialog (ใช้ <dialog> ของ HTML: มี focus trap + ปุ่ม Esc ในตัว) ---------- */
  function dialog({ title, html = '', confirmText, cancelText, danger = false, onConfirm, hideCancel = false }) {
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'modal';
      d.setAttribute('aria-labelledby', 'modal-title');
      d.innerHTML = `
        <form class="modal-card" novalidate>
          <h2 class="modal-title" id="modal-title">${esc(title)}</h2>
          <div class="modal-body">${html}</div>
          <div class="modal-actions">
            ${hideCancel ? '' : `<button type="button" class="btn btn-ghost" data-cancel>${esc(cancelText || t('common.cancel', 'ยกเลิก'))}</button>`}
            <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(confirmText || t('common.confirm', 'ยืนยัน'))}</button>
          </div>
        </form>`;
      document.body.appendChild(d);
      const form = $('form', d);
      let settled = false;
      const close = (value) => {
        if (settled) return;
        settled = true;
        d.close();
        d.remove();
        resolve(value);
      };
      $('[data-cancel]', d)?.addEventListener('click', () => close(false));
      d.addEventListener('cancel', (e) => { e.preventDefault(); close(false); });
      d.addEventListener('click', (e) => { if (e.target === d) close(false); }); // แตะพื้นหลัง = ยกเลิก
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!onConfirm) return close(true);
        const btn = $('[type=submit]', form);
        btn.disabled = true;
        try {
          const r = await onConfirm(form);
          if (r !== false) close(r ?? true);
        } finally {
          btn.disabled = false;
        }
      });
      d.showModal();
      ($('input, select, textarea', d) || $('[type=submit]', d)).focus();
    });
  }

  const confirm = (opts) => dialog(opts);

  /** กล่องเลื่อนกำหนดส่ง (ใช้ในหน้าแจ้งเตือน) */
  function rescheduleDialog(task) {
    const base = task.due ? new Date(task.due) : new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateVal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const timeVal = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const init = new Date(Math.max(base.getTime(), Date.now()) + 3600e3);

    return dialog({
      title: t('snooze.title', 'เลื่อนเวลา'),
      confirmText: t('common.save', 'บันทึก'),
      html: `
        <p class="muted">${esc(task.title)}</p>
        <div class="chip-row" role="group" aria-label="ตัวเลือกด่วน">
          <button type="button" class="chip-btn" data-quick="1h">${esc(t('snooze.plus1h', '+1 ชั่วโมง'))}</button>
          <button type="button" class="chip-btn" data-quick="tomorrow">${esc(t('snooze.tomorrow', 'พรุ่งนี้ 09:00'))}</button>
          <button type="button" class="chip-btn" data-quick="week">${esc(t('snooze.nextWeek', '+1 สัปดาห์'))}</button>
        </div>
        <div class="field-row">
          <div class="field"><label for="rs-date">${esc(t('form.date', 'วันที่ครบกำหนด'))}</label><input type="date" id="rs-date" name="date" value="${dateVal(init)}" required></div>
          <div class="field"><label for="rs-time">${esc(t('form.time', 'เวลา'))}</label><input type="time" id="rs-time" name="time" value="${timeVal(init)}" required></div>
        </div>`,
      onConfirm: (form) => {
        const ok = Validator.validateAll(form, {
          date: [{ rule: 'required' }, { test: (v, f) => new Date(`${v}T${f.time.value || '00:00'}`) > new Date(), msg: t('form.past', 'วันเวลาครบกำหนดต้องไม่อยู่ในอดีต') }],
          time: [{ rule: 'required' }],
        });
        if (!ok) return false;
        Store.setDue(task.id, `${form.date.value}T${form.time.value}`);
        return true;
      },
    }).then((saved) => saved);
  }

  // ปุ่มลัดในกล่องเลื่อนเวลา
  document.addEventListener('click', (e) => {
    const q = e.target.closest('[data-quick]');
    if (!q) return;
    const form = q.closest('form');
    const d = new Date();
    if (q.dataset.quick === '1h') d.setHours(d.getHours() + 1);
    if (q.dataset.quick === 'tomorrow') { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); }
    if (q.dataset.quick === 'week') d.setDate(d.getDate() + 7);
    const iso = Seed.toLocalISO(d);
    form.date.value = iso.slice(0, 10);
    form.time.value = iso.slice(11, 16);
  });

  /* ---------- ทำเสร็จ/กู้คืน + toast เลิกทำ (ใช้หลายหน้า) ---------- */
  function toggleDone(id, done, rerender) {
    const { task, spawned } = Store.setDone(id, done);
    if (!task) return;
    rerender?.();
    const msg = done
      ? (spawned ? t('toast.spawned', 'ทำเสร็จแล้ว · สร้างรอบถัดไป ({when})', { when: fmtDue(spawned.due) }) : t('toast.done', 'ทำเสร็จแล้ว'))
      : t('toast.reopened', 'กู้คืนเป็นงานค้างแล้ว');
    toast(msg, {
      type: 'success',
      actionLabel: t('common.undo', 'เลิกทำ'),
      onAction: () => { Store.setDone(id, !done); rerender?.(); },
    });
  }

  /** ลบงานพร้อมกล่องยืนยัน (กฎข้อ 6 ใน DESIGN.md) */
  async function confirmDeleteTask(task) {
    return confirm({
      title: t('detail.confirmDelete', 'ลบงานนี้?'),
      html: `<p>${esc(t('detail.confirmDeleteMsg', '"{title}" และงานย่อยทั้งหมดจะถูกลบ', { title: task.title }))}</p>`,
      confirmText: t('common.delete', 'ลบ'),
      danger: true,
    });
  }

  /* ---------- ท่าทางปัดบนการ์ดงาน (หน้า 3) ---------- */
  function enableSwipe(list, { onLeft, onRight, threshold = 80 }) {
    let card = null, startX = 0, startY = 0, dx = 0, axis = null;

    list.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('.task-card');
      if (!c || e.target.closest('.check') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      card = c; startX = e.clientX; startY = e.clientY; dx = 0; axis = null;
    });

    list.addEventListener('pointermove', (e) => {
      if (!card) return;
      const mx = e.clientX - startX, my = e.clientY - startY;
      if (!axis && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
        axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
        if (axis === 'x') card.setPointerCapture(e.pointerId);
      }
      if (axis !== 'x') return;
      dx = Math.max(-140, Math.min(140, mx));
      card.classList.add('swiping');
      card.style.transform = `translateX(${dx}px)`;
      card.parentElement.dataset.swipe = dx > 0 ? 'right' : 'left';
      card.parentElement.classList.toggle('swipe-armed', Math.abs(dx) > threshold);
    });

    const end = () => {
      if (!card) return;
      const c = card, id = c.dataset.id, wasX = axis === 'x', d = dx;
      card = null;
      c.classList.remove('swiping');
      c.style.transform = '';
      c.parentElement.classList.remove('swipe-armed');
      delete c.parentElement.dataset.swipe;
      if (!wasX) return;
      c.dataset.justSwiped = '1'; // กันไม่ให้ click เปิดหน้ารายละเอียดหลังปัด
      setTimeout(() => delete c.dataset.justSwiped, 300);
      if (d > threshold) onRight(id);
      else if (d < -threshold) onLeft(id);
    };
    list.addEventListener('pointerup', end);
    list.addEventListener('pointercancel', end);
    list.addEventListener('click', (e) => {
      const c = e.target.closest('.task-card');
      if (c && c.dataset.justSwiped) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  /* ---------- แถบแจ้งสถานะออฟไลน์ (ช่องว่าง G-2 / NFR-05) ---------- */
  function initOffline() {
    if ($('#offline-banner')) return;
    const b = document.createElement('div');
    b.id = 'offline-banner';
    b.className = 'offline-banner';
    b.setAttribute('role', 'status');
    b.innerHTML = `${icon('wifiOff', 18)}<span>${esc(t('offline', 'ออฟไลน์อยู่ — ข้อมูลบันทึกไว้ในเครื่องและจะซิงก์เมื่อกลับมาออนไลน์'))}</span>`;
    document.body.prepend(b);
    const update = () => { b.hidden = navigator.onLine; };
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
  }

  function initials(name) {
    const words = (name || '?').trim().split(/\s+/);
    const first = [...words[0]][0];
    // ภาษาอังกฤษใช้ 2 ตัวอักษร (JD) / ภาษาไทยใช้ตัวแรกตัวเดียว (สระนำหน้าทำให้อ่านแปลก)
    return /[A-Za-z]/.test(first) && words[1] ? (first + [...words[1]][0]).toUpperCase() : first.toUpperCase();
  }

  return {
    $, $$, esc, icon, prioLabel, reminderLabel, repeatLabel,
    fmtDue, fmtFullDue, fmtLongDate, fmtTime, fmtRelative, relDay, dayDiff,
    isOverdue, isToday, isPastDay, startOfWeek, inThisWeek, progressOf,
    catMap, taskCard, emptyState, requireAuth, applyPrefs, renderNav, goBack, bindBackButtons,
    toast, setFlash, showFlash, dialog, confirm, rescheduleDialog, toggleDone, confirmDeleteTask,
    enableSwipe, initOffline, initials,
  };
})();

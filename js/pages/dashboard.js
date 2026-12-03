/* หน้าจอ 2: Dashboard — สรุปงานวันนี้ / เกินกำหนด / เสร็จสัปดาห์นี้ (FR-08, US-07) */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, esc, icon } = UI;

  UI.renderNav('dashboard');
  $('#fab').innerHTML = icon('plus', 30);
  $('#avatar').textContent = UI.initials(user.name);

  // คำทักทายตามช่วงเวลา + วันที่แบบเต็ม (ภาษาไทยแสดงปี พ.ศ. อัตโนมัติ)
  $('#greeting').textContent = t('dash.hello', 'สวัสดี, {name}', { name: user.name.split(' ')[0] });
  $('#today-date').textContent = UI.fmtLongDate(new Date());

  function render() {
    const tasks = Store.tasks();
    const cats = UI.catMap();

    const today = tasks
      .filter(UI.isToday)
      .sort((a, b) => a.done - b.done || a.due.localeCompare(b.due)); // ค้างก่อน แล้วเรียงตามเวลา
    const overdue = tasks
      .filter((x) => UI.isOverdue(x) && UI.isPastDay(x))
      .sort((a, b) => a.due.localeCompare(b.due));
    const weekStart = UI.startOfWeek();
    const weekDone = tasks.filter((x) => x.done && x.completedAt && new Date(x.completedAt) >= weekStart);

    $('#stat-today').textContent = today.length;
    $('#stat-overdue').textContent = overdue.length;
    $('#stat-week').textContent = weekDone.length;

    const doneToday = today.filter((x) => x.done).length;
    const pct = today.length ? Math.round((doneToday / today.length) * 100) : 0;
    $('#progress-pct').textContent = `${pct}% (${doneToday}/${today.length})`;
    const bar = $('#progress-bar');
    bar.setAttribute('aria-valuenow', pct);
    bar.style.setProperty('--p', pct + '%');

    $('#today-list').innerHTML = today.length
      ? today.map((x) => UI.taskCard(x, cats)).join('')
      : UI.emptyState(t('dash.emptyToday', 'วันนี้ยังไม่มีงาน แตะ + เพื่อเพิ่มงาน'), '', 'inbox');

    $('#overdue-section').hidden = false;
    $('#overdue-list').innerHTML = overdue.length
      ? overdue.map((x) => UI.taskCard(x, cats)).join('')
      : UI.emptyState(t('dash.emptyOverdue', 'ไม่มีงานเกินกำหนด เยี่ยมมาก!'), '', 'check');

    UI.renderNav('dashboard'); // อัปเดตตัวเลขแจ้งเตือน
  }

  // ติ๊กเสร็จจากหน้าหลักได้ทันที (event delegation)
  $('#main').addEventListener('change', (e) => {
    if (e.target.dataset.action !== 'toggle') return;
    const id = e.target.closest('.task-card').dataset.id;
    UI.toggleDone(id, e.target.checked, render);
  });

  render();
  UI.showFlash(render);
  // รีเฟรชทุกนาที เพื่อให้สถานะ "เกินกำหนด" ถูกต้องเมื่อเปิดหน้าค้างไว้
  setInterval(render, 60000);
  window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });
})();

/* หน้าจอ 3 + 6: รายการงาน ค้นหา กรอง เรียง ปัดลบ/ปัดเสร็จ (FR-02, FR-05, FR-06) */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, $$, esc, icon } = UI;

  UI.renderNav('tasks');
  $('#fab').innerHTML = icon('plus', 30);
  $('#search-icon').outerHTML = icon('search', 18);

  /* ---------- สถานะของหน้า (จำไว้ใน sessionStorage เมื่อกลับจากหน้ารายละเอียด) ---------- */
  const STATE_KEY = 'taskmate:list-state';
  const DEFAULT = { q: '', tab: 'all', sort: 'priority', status: 'all', priorities: [], categories: [], from: '', to: '' };
  let state = { ...DEFAULT, ...JSON.parse(sessionStorage.getItem(STATE_KEY) || '{}') };
  const params = new URLSearchParams(location.search);
  if (params.get('tab')) state.tab = params.get('tab'); // ลิงก์จาก Dashboard เช่น ?tab=today
  const persist = () => sessionStorage.setItem(STATE_KEY, JSON.stringify(state));

  const PRIO_RANK = { high: 0, medium: 1, low: 2 };

  /** กรองงานตามสถานะ (ใช้ทั้งรายการจริง และนับจำนวนก่อนกด "แสดงผลลัพธ์") */
  function applyFilters(tasks, s) {
    const q = s.q.trim().toLowerCase();
    const cats = UI.catMap();
    return tasks.filter((x) => {
      if (s.tab === 'today' && !UI.isToday(x)) return false;
      if (s.tab === 'week' && !UI.inThisWeek(x.due)) return false;
      if (s.tab === 'done' && !x.done) return false;
      if (s.status === 'open' && x.done) return false;
      if (s.status === 'done' && !x.done) return false;
      if (s.priorities.length && !s.priorities.includes(x.priority)) return false;
      if (s.categories.length && !s.categories.includes(x.categoryId || 'none')) return false;
      const day = x.due ? x.due.slice(0, 10) : null;
      if (s.from && (!day || day < s.from)) return false;
      if (s.to && (!day || day > s.to)) return false;
      if (q) {
        const hay = [x.title, x.description, cats[x.categoryId]?.name, ...x.subtasks.map((st) => st.title)].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function sortTasks(list, s) {
    const byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999');
    return list.sort((a, b) => {
      if (s.tab === 'done') return (b.completedAt || '').localeCompare(a.completedAt || '');
      if (a.done !== b.done) return a.done - b.done; // งานค้างอยู่บนเสมอ
      if (s.sort === 'priority') return PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || byDue(a, b);
      if (s.sort === 'due') return byDue(a, b) || PRIO_RANK[a.priority] - PRIO_RANK[b.priority];
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  const activeFilterCount = (s) =>
    (s.status !== 'all') + (s.priorities.length > 0) + (s.categories.length > 0) + (!!s.from || !!s.to);

  /* ---------- วาดรายการ ---------- */
  function render() {
    const list = sortTasks(applyFilters(Store.tasks(), state), state);
    const cats = UI.catMap();
    $('#task-list').innerHTML = list.length
      ? list.map((x) => UI.taskCard(x, cats, { swipe: true })).join('')
      : UI.emptyState(t('tasks.empty', 'ไม่พบงานที่ตรงเงื่อนไข'), esc(t('tasks.emptyHint', 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง')), 'search');
    $('#result-count').textContent = t('tasks.count', '{n} งาน', { n: list.length });

    $$('.tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === state.tab));
    $('#sort').value = state.sort;
    const n = activeFilterCount(state);
    $('#filter-count').hidden = !n;
    $('#filter-count').textContent = n;
    UI.renderNav('tasks');
    persist();
  }

  /* ---------- ค้นหา (หน่วงเวลาเล็กน้อยเพื่อไม่ให้วาดใหม่ทุกตัวอักษร) ---------- */
  const q = $('#q');
  q.value = state.q;
  let debounce;
  q.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.q = q.value; render(); }, 150);
  });

  $('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('.tab');
    if (!b) return;
    state.tab = b.dataset.tab;
    history.replaceState(null, '', `?tab=${state.tab}`);
    render();
  });
  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });

  /* ---------- ติ๊กเสร็จ ---------- */
  const list = $('#task-list');
  list.addEventListener('change', (e) => {
    if (e.target.dataset.action !== 'toggle') return;
    UI.toggleDone(e.target.closest('.task-card').dataset.id, e.target.checked, render);
  });

  /* ---------- ปัดซ้าย = ลบ (มีกล่องยืนยัน + เลิกทำ), ปัดขวา = เสร็จ/กู้คืน ---------- */
  async function deleteWithUndo(id) {
    const task = Store.getTask(id);
    if (!task || !(await UI.confirmDeleteTask(task))) return;
    const removed = Store.deleteTask(id);
    render();
    UI.toast(t('toast.deleted', 'ลบงานแล้ว'), {
      actionLabel: t('common.undo', 'เลิกทำ'),
      onAction: () => { Store.restoreTask(removed); render(); },
    });
  }
  UI.enableSwipe(list, {
    onLeft: deleteWithUndo,
    onRight: (id) => { const x = Store.getTask(id); if (x) UI.toggleDone(id, !x.done, render); },
  });

  /* ---------- หน้าจอ 6: Bottom Sheet ตัวกรอง ---------- */
  const sheet = $('#filter-sheet');
  const form = $('#filter-form');

  function buildCategoryChips() {
    const cats = Store.categories();
    $('#cat-chips').innerHTML = [...cats, { id: 'none', name: t('common.noCategory', 'ไม่มีหมวด'), color: '#9AA3B0' }]
      .map((c) => `<input type="checkbox" name="category" id="fc-${esc(c.id)}" value="${esc(c.id)}">
        <label for="fc-${esc(c.id)}"><span class="dot" style="--c:${esc(c.color)}"></span>${esc(c.name)}</label>`).join('');
  }

  /** อ่านค่าจากฟอร์ม → state ฉบับร่าง (ยังไม่ใช้จนกว่าจะกดแสดงผลลัพธ์) */
  function readForm() {
    const checked = (name) => $$(`[name="${name}"]:checked`, form).map((i) => i.value);
    return {
      ...state,
      status: form.status.value || 'all',
      priorities: checked('priority'),
      categories: checked('category'),
      from: form.from.value,
      to: form.to.value,
    };
  }

  function fillForm(s) {
    form.status.value = s.status;
    $$('[name="priority"]', form).forEach((i) => { i.checked = s.priorities.includes(i.value); });
    $$('[name="category"]', form).forEach((i) => { i.checked = s.categories.includes(i.value); });
    form.from.value = s.from;
    form.to.value = s.to;
  }

  // ปุ่มบอกจำนวนผลลัพธ์ก่อนกด
  function updateCount() {
    const n = applyFilters(Store.tasks(), readForm()).length;
    $('#apply-btn').textContent = t('filter.show', 'แสดงผลลัพธ์ ({n} งาน)', { n });
  }

  const v = Validator.attach(form, {
    to: [{ test: (val, f) => !val || !f.from.value || val >= f.from.value, msg: t('filter.rangeError', 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่ม') }],
  }, () => {
    state = readForm();
    sheet.close();
    render();
  });

  form.addEventListener('change', (e) => {
    if (e.target.name === 'from' || e.target.name === 'to') v.validateField('to');
    updateCount();
  });

  $('#filter-btn').addEventListener('click', () => {
    buildCategoryChips();
    fillForm(state);
    v.reset();
    updateCount();
    sheet.showModal();
  });
  $('#clear-filters').addEventListener('click', () => {
    fillForm({ ...DEFAULT });
    v.reset();
    updateCount();
  });
  // แตะพื้นหลังเพื่อปิด
  sheet.addEventListener('click', (e) => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) sheet.close();
  });

  render();
  UI.showFlash(render);
  window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });
})();

/* หน้าจอ 4: เพิ่ม / แก้ไขงาน (FR-01, 02, 03, 04, 07, 09 / US-01, 02, 03, 05)
 * เพิ่มงานได้ใน 3 ขั้นตอน: แตะ + → พิมพ์ชื่อ → บันทึก (NFR-02) */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, $$, esc, icon } = UI;

  UI.renderNav('tasks');
  UI.bindBackButtons('tasks.html');
  $('#back-icon').outerHTML = icon('back', 20);

  const form = $('#task-form');
  const f = form.elements; // ใช้ f.title แทน form.title (form.title คือ attribute ของ <form> เอง)
  const editId = new URLSearchParams(location.search).get('id');
  const editing = editId ? Store.getTask(editId) : null;

  if (editId && !editing) {
    UI.setFlash({ message: t('detail.notFound', 'ไม่พบงานนี้'), type: 'info' });
    location.replace('tasks.html');
    return;
  }

  /* ---------- ตัวเลือกหมวดหมู่ ---------- */
  f.category.innerHTML =
    `<option value="">${esc(t('common.noCategory', 'ไม่มีหมวด'))}</option>` +
    Store.categories().map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');

  // โหมด PHP (ฟอร์มมี action): ใช้หมวดหมู่จากฐานข้อมูล เพราะ PHP ต้องการ category_id จริง ไม่ใช่ id ใน localStorage
  if (form.getAttribute('action')) {
    const noCat = `<option value="">${esc(t('common.noCategory', 'ไม่มีหมวด'))}</option>`;
    f.category.innerHTML = noCat;
    fetch('php/categories.php', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : []))
      .then((cats) => {
        f.category.innerHTML = noCat + cats.map((c) => `<option value="${esc(String(c.id))}">${esc(c.name)}</option>`).join('');
      })
      .catch(() => { /* ติดต่อไม่ได้: คงไว้แค่ "ไม่มีหมวด" ยังบันทึกงานได้ */ });
  }

  /* ---------- งานย่อยแบบเพิ่ม/ลบได้ ---------- */
  const subList = $('#subtask-list');
  function addSubtaskRow(s = { id: '', title: '', done: false }, focus = false) {
    const li = document.createElement('li');
    li.dataset.id = s.id;
    li.innerHTML = `
      <label class="check">
        <input type="checkbox" class="sub-done" ${s.done ? 'checked' : ''} aria-label="งานย่อยเสร็จแล้ว">
        <span class="check-box" aria-hidden="true">${icon('check', 16)}</span>
      </label>
      <input type="text" class="sub-title" name="subtasks[]" value="${esc(s.title)}" maxlength="100" placeholder="${esc(t('form.subPh', 'ชื่องานย่อย'))}" aria-label="${esc(t('form.subPh', 'ชื่องานย่อย'))}">
      <button type="button" class="icon-btn sub-remove" aria-label="${esc(t('form.removeSub', 'ลบงานย่อย'))}">${icon('x', 20)}</button>`;
    subList.appendChild(li);
    if (focus) $('.sub-title', li).focus();
  }
  $('#add-subtask').addEventListener('click', () => addSubtaskRow(undefined, true));
  subList.addEventListener('click', (e) => {
    const rm = e.target.closest('.sub-remove');
    if (!rm) return;
    const li = rm.closest('li');
    const next = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    (next ? $('.sub-title', next) : $('#add-subtask')).focus();
  });
  // กด Enter ในช่องงานย่อย = เพิ่มแถวใหม่ (ไม่ส่งฟอร์ม)
  subList.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('sub-title')) {
      e.preventDefault();
      if (e.target.value.trim()) addSubtaskRow(undefined, true);
    }
  });

  /* ---------- ตัวนับตัวอักษรรายละเอียด ---------- */
  const updateCount = () => { $('#desc-count').textContent = `${f.description.value.length}/500`; };
  f.description.addEventListener('input', updateCount);

  /* ---------- เติมข้อมูล (โหมดแก้ไข) หรือค่าเริ่มต้น (โหมดเพิ่ม) ---------- */
  if (editing) {
    document.title = 'TaskMate — แก้ไขงาน';
    $('#page-title').textContent = t('form.edit', 'แก้ไขงาน');
    f.task_id.value = editing.id; // ส่ง id ไปให้ PHP รู้ว่าเป็นโหมดแก้ไข
    f.title.value = editing.title;
    f.description.value = editing.description;
    if (editing.due) { f.date.value = editing.due.slice(0, 10); f.time.value = editing.due.slice(11, 16); }
    form.querySelector(`[name="priority"][value="${editing.priority}"]`).checked = true;
    f.category.value = editing.categoryId || '';
    f.reminder.value = editing.reminder;
    f.repeat.value = editing.repeat;
    editing.subtasks.forEach((s) => addSubtaskRow(s));
  } else {
    $('#page-title').textContent = t('form.new', 'เพิ่มงานใหม่');
    f.reminder.value = user.settings.defaultReminder || 'none';
    // ค่าเริ่มต้นของการแจ้งเตือนจะมีผลเมื่อมีวันที่เท่านั้น → ถ้าไม่ใส่วันที่ระบบจะตั้งเป็น "ไม่แจ้งเตือน" ให้
  }
  updateCount();
  f.title.focus();

  /* ---------- Validation ---------- */
  const needsDate = () => !!f.time.value || f.repeat.value !== 'none';
  const schema = {
    title: [
      { rule: 'required', msg: t('form.titleRequired', 'กรุณาใส่ชื่องาน') },
      { rule: 'maxLength', arg: 100 },
    ],
    description: [{ rule: 'maxLength', arg: 500 }],
    date: [
      { test: (v) => !!v || !needsDate(), msg: t('form.dateRequired', 'กรุณาเลือกวันที่ครบกำหนด (จำเป็นเมื่อตั้งเวลาหรือทำซ้ำ)') },
      {
        // ห้ามตั้งวันในอดีตตอน "เพิ่ม" งานใหม่ (ตอนแก้ไขอนุญาต เผื่อแก้งานที่เกินกำหนดแล้ว)
        test: (v) => editing || !v || new Date(`${v}T${f.time.value || '23:59'}`) >= new Date(Date.now() - 60e3),
        msg: t('form.past', 'วันเวลาครบกำหนดต้องไม่อยู่ในอดีต'),
      },
    ],
  };

  const v = Validator.attach(form, schema, save);
  // ช่องที่มีผลต่อ "วันที่" → ตรวจวันที่ใหม่
  ['time', 'repeat'].forEach((n) => f[n].addEventListener('change', () => { if (v.isTouched('date') || f.date.value) v.validateField('date'); }));

  function validateSubtasks() {
    const titles = $$('.sub-title', subList);
    const tooLong = titles.find((i) => i.value.trim().length > 100);
    $('#subtask-error').textContent = tooLong ? t('v.max', 'ต้องไม่เกิน {n} ตัวอักษร', { n: 100 }) : '';
    if (tooLong) tooLong.focus();
    return !tooLong;
  }

  function save() {
    if (!validateSubtasks()) return;
    // โหมด PHP: ถ้าฟอร์มมี action ให้ส่งไปให้ PHP ตรวจและแสดงผล (ลบ action ออกจาก HTML = กลับไปโหมด localStorage)
    if (form.getAttribute('action')) { form.submit(); return; }
    const date = f.date.value;
    const due = date ? `${date}T${f.time.value || '23:59'}` : null;
    const data = {
      title: f.title.value.trim(),
      description: f.description.value.trim(),
      due,
      priority: form.querySelector('[name="priority"]:checked').value,
      categoryId: f.category.value || null,
      reminder: due ? f.reminder.value : 'none',
      repeat: due ? f.repeat.value : 'none',
      subtasks: $$('li', subList)
        .map((li) => ({ id: li.dataset.id || undefined, title: $('.sub-title', li).value.trim(), done: $('.sub-done', li).checked }))
        .filter((s) => s.title),
    };

    if (editing) {
      // งานย่อยที่เพิ่มใหม่ในโหมดแก้ไขยังไม่มี id → สร้างให้
      data.subtasks = data.subtasks.map((s) => ({ ...s, id: s.id || `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }));
      Store.saveTask({ ...data, id: editing.id });
      UI.setFlash({ message: t('form.updated', 'บันทึกการแก้ไขแล้ว') });
      location.replace(`task-detail.html?id=${encodeURIComponent(editing.id)}`);
    } else {
      Store.saveTask(data);
      UI.setFlash({ message: t('form.saved', 'บันทึกแล้ว') });
      // ตาม User Flow: บันทึกแล้วไปหน้ารายการ เห็นงานใหม่ทันที (US-01)
      sessionStorage.removeItem('taskmate:list-state');
      location.replace('tasks.html?tab=all');
    }
  }
})();

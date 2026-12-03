/* หน้าจอ 8: จัดการหมวดหมู่ — เพิ่ม / แก้ไข / ลบ (FR-03, กฎข้อ 5: ลบหมวดไม่ลบงาน) */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, esc, icon } = UI;

  UI.renderNav('settings');
  UI.bindBackButtons('settings.html');
  $('#back-icon').outerHTML = icon('back', 20);

  const colorName = (c) => (currentLang() === 'en' ? c.en : c.name);

  /** HTML ตัวเลือกสี (radio) — ใช้ทั้งฟอร์มเพิ่มและกล่องแก้ไข */
  function colorPicker(prefix, selected = '') {
    return Seed.COLORS.map((c, i) => `
      <input type="radio" name="color" id="${prefix}-${i}" value="${c.value}" ${c.value === selected ? 'checked' : ''}>
      <label for="${prefix}-${i}" style="--c:${c.value}" title="${esc(colorName(c))}">
        ${icon('check', 20)}<span class="sr-only">${esc(colorName(c))}</span>
      </label>`).join('');
  }

  const nameRules = (exceptId) => [
    { rule: 'required', msg: t('cat.nameRequired', 'กรุณาใส่ชื่อหมวดหมู่') },
    { rule: 'maxLength', arg: 30 },
    { test: (v) => !Store.categoryNameTaken(v, exceptId), msg: t('cat.nameTaken', 'มีหมวดหมู่ชื่อนี้แล้ว') },
  ];
  const colorRules = [{ rule: 'required', msg: t('cat.colorRequired', 'กรุณาเลือกสี') }];

  function render() {
    const cats = Store.categories();
    const counts = {};
    Store.tasks().forEach((x) => { if (!x.done && x.categoryId) counts[x.categoryId] = (counts[x.categoryId] || 0) + 1; });
    $('#cat-list').innerHTML = cats.length
      ? cats.map((c) => `
        <li class="cat-row" data-id="${esc(c.id)}">
          <span class="dot" style="--c:${esc(c.color)}" aria-hidden="true"></span>
          <div class="cat-info"><strong>${esc(c.name)}</strong><span>${esc(t('cat.count', '{n} งานค้าง', { n: counts[c.id] || 0 }))}</span></div>
          <button type="button" class="btn-link" data-act="edit" aria-label="${esc(t('common.edit', 'แก้ไข'))} ${esc(c.name)}">${esc(t('common.edit', 'แก้ไข'))}</button>
          <button type="button" class="btn-link danger" data-act="delete" aria-label="${esc(t('common.delete', 'ลบ'))} ${esc(c.name)}">${esc(t('common.delete', 'ลบ'))}</button>
        </li>`).join('')
      : UI.emptyState(t('cat.empty', 'ยังไม่มีหมวดหมู่'));
  }

  /* ---------- เพิ่มหมวดหมู่ ---------- */
  const form = $('#cat-form');
  $('#color-picker').innerHTML = colorPicker('nc');
  const v = Validator.attach(form, { name: nameRules(null), color: colorRules }, () => {
    if (form.getAttribute('action')) { form.submit(); return; } // โหมด PHP (ลบ action = โหมด localStorage)
    const c = Store.addCategory(form.elements.name.value, form.elements.color.value);
    form.reset();
    v.reset();
    render();
    UI.toast(t('cat.added', 'เพิ่มหมวดหมู่ "{name}" แล้ว', { name: c.name }), { type: 'success' });
    form.elements.name.focus();
  });

  /* ---------- แก้ไข / ลบ ---------- */
  $('#cat-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const c = Store.getCategory(btn.closest('.cat-row').dataset.id);
    if (!c) return;

    if (btn.dataset.act === 'edit') {
      const ok = await UI.dialog({
        title: t('cat.editTitle', 'แก้ไขหมวดหมู่'),
        confirmText: t('common.save', 'บันทึก'),
        html: `
          <div class="field">
            <label for="ed-name">${esc(t('cat.name', 'ชื่อหมวดหมู่'))}</label>
            <input type="text" id="ed-name" name="name" maxlength="30" value="${esc(c.name)}">
          </div>
          <fieldset class="field"><legend>${esc(t('cat.color', 'เลือกสี'))}</legend>
            <div class="color-picker">${colorPicker('ec', c.color)}</div>
          </fieldset>`,
        onConfirm: (f) => {
          if (!Validator.validateAll(f, { name: nameRules(c.id), color: colorRules })) return false;
          Store.updateCategory(c.id, { name: f.elements.name.value, color: f.elements.color.value });
          return true;
        },
      });
      if (ok) { render(); UI.toast(t('cat.updated', 'แก้ไขหมวดหมู่แล้ว'), { type: 'success' }); }
    }

    if (btn.dataset.act === 'delete') {
      const ok = await UI.confirm({
        title: t('cat.confirmDelete', 'ลบหมวดหมู่ "{name}"?', { name: c.name }),
        html: `<p>${esc(t('cat.note', 'ลบหมวดหมู่ไม่ลบงานในหมวดนั้น งานจะไปอยู่ที่ "ไม่มีหมวด"'))}</p>`,
        confirmText: t('common.delete', 'ลบ'),
        danger: true,
      });
      if (!ok) return;
      const moved = Store.deleteCategory(c.id);
      render();
      UI.toast(t('cat.deleted', 'ลบหมวดหมู่แล้ว (ย้าย {n} งานไป "ไม่มีหมวด")', { n: moved }), { type: 'success' });
    }
  });

  render();
})();

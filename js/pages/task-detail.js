/* หน้าจอ 5: รายละเอียดงาน — ติ๊กงานย่อย ดูความคืบหน้า ทำเสร็จ ลบ (FR-01, 05, 07 / US-05) */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, esc, icon } = UI;

  UI.renderNav('tasks');
  UI.bindBackButtons('tasks.html');
  $('#back-icon').outerHTML = icon('back', 20);

  const id = new URLSearchParams(location.search).get('id');
  const main = $('#main');

  function render() {
    const task = Store.getTask(id);
    if (!task) {
      $('#edit-link').hidden = true;
      main.innerHTML = `<ul>${UI.emptyState(t('detail.notFound', 'ไม่พบงานนี้'), esc(t('detail.notFoundHint', 'งานอาจถูกลบไปแล้ว')), 'alert')}</ul>
        <div class="btn-row"><a class="btn btn-primary" href="tasks.html">${esc(t('tasks.title', 'งานทั้งหมด'))}</a></div>`;
      return;
    }
    $('#edit-link').href = `task-form.html?id=${encodeURIComponent(task.id)}`;
    const cat = Store.getCategory(task.categoryId);
    const p = UI.progressOf(task);
    const late = UI.isOverdue(task);

    main.innerHTML = `
      <div class="detail-head${task.done ? ' is-done' : ''}">
        <label class="check">
          <input type="checkbox" id="done-check" ${task.done ? 'checked' : ''} aria-label="${esc(t('detail.markDone', 'ทำเครื่องหมายว่าเสร็จ'))}">
          <span class="check-box" aria-hidden="true">${icon('check', 16)}</span>
        </label>
        <h2>${esc(task.title)}</h2>
      </div>
      ${task.done && task.completedAt ? `<p class="done-banner">${icon('check', 16)} ${esc(t('detail.completedAt', 'ทำเสร็จเมื่อ {when}', { when: UI.fmtDue(task.completedAt) }))}</p>` : ''}

      <div class="tag-row">
        <span class="pill prio-badge prio-badge-${task.priority}">${esc(UI.prioLabel(task.priority))}</span>
        <span class="chip ${cat ? 'chip-cat' : ''}" ${cat ? `style="--c:${esc(cat.color)}"` : ''}>${esc(cat ? cat.name : t('common.noCategory', 'ไม่มีหมวด'))}</span>
      </div>

      <dl class="info-list">
        <div><dt>${esc(t('detail.due', 'กำหนดส่ง'))}</dt><dd class="${late ? 'text-danger' : ''}">${esc(UI.fmtFullDue(task.due))}${late ? ` · ${esc(t('dash.overdue', 'เกินกำหนด'))}` : ''}</dd></div>
        <div><dt>${esc(t('detail.reminder', 'แจ้งเตือน'))}</dt><dd>${esc(UI.reminderLabel(task.reminder))}</dd></div>
        <div><dt>${esc(t('detail.repeat', 'ทำซ้ำ'))}</dt><dd>${esc(UI.repeatLabel(task.repeat))}</dd></div>
      </dl>

      <section class="detail-block">
        <h3>${esc(t('detail.desc', 'รายละเอียด'))}</h3>
        <p class="${task.description ? '' : 'muted'}" style="white-space:pre-wrap">${esc(task.description || t('detail.noDesc', 'ไม่มีรายละเอียด'))}</p>
      </section>

      <section class="detail-block" aria-labelledby="sub-head">
        <div class="progress-head">
          <h3 id="sub-head">${esc(t('detail.subtasks', 'งานย่อย'))} (${p.d}/${p.n})</h3>
          <span class="pct">${p.pct}%</span>
        </div>
        <div class="progress" role="progressbar" aria-labelledby="sub-head" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}" style="--p:${p.pct}%"><span></span></div>
        <ul class="subtask-list" id="subtasks">
          ${task.subtasks.map((s) => `
            <li class="${s.done ? 'done' : ''}" data-sub="${esc(s.id)}">
              <label class="check">
                <input type="checkbox" data-action="sub" ${s.done ? 'checked' : ''} aria-label="${esc(s.title)}">
                <span class="check-box" aria-hidden="true">${icon('check', 16)}</span>
              </label>
              <span class="sub-title">${esc(s.title)}</span>
              <button type="button" class="icon-btn" data-action="sub-remove" aria-label="${esc(t('form.removeSub', 'ลบงานย่อย'))}: ${esc(s.title)}">${icon('x', 18)}</button>
            </li>`).join('')}
        </ul>
        <form class="inline-add" id="sub-form" hidden novalidate>
          <label for="new-sub" class="sr-only">${esc(t('form.subPh', 'ชื่องานย่อย'))}</label>
          <input type="text" id="new-sub" name="sub" maxlength="100" placeholder="${esc(t('form.subPh', 'ชื่องานย่อย'))}">
          <button type="submit" class="btn btn-primary">${esc(t('common.save', 'บันทึก'))}</button>
        </form>
        <button type="button" class="btn-link" id="show-sub-form">${esc(t('form.addSub', '+ เพิ่มงานย่อย'))}</button>
      </section>

      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-block btn-lg" id="done-btn">
          ${esc(task.done ? t('detail.markOpen', 'กู้คืนเป็นงานค้าง') : t('detail.markDone', 'ทำเครื่องหมายว่าเสร็จ'))}
        </button>
        <button type="button" class="btn btn-outline-danger btn-block" id="delete-btn">${icon('trash', 18)} ${esc(t('detail.delete', 'ลบงาน'))}</button>
      </div>`;
  }

  /* ---------- การกระทำ (event delegation บน main เพราะ render ใหม่บ่อย) ---------- */
  const toggleDone = (done) => UI.toggleDone(id, done, render);

  main.addEventListener('change', (e) => {
    if (e.target.id === 'done-check') toggleDone(e.target.checked);
    if (e.target.dataset.action === 'sub') {
      const subId = e.target.closest('li').dataset.sub;
      Store.toggleSubtask(id, subId);
      render();
      $(`[data-sub="${CSS.escape(subId)}"] input`)?.focus(); // คงโฟกัสไว้ที่เดิม (ผู้ใช้คีย์บอร์ด)
    }
  });

  main.addEventListener('click', async (e) => {
    const target = e.target.closest('button');
    if (!target) return;
    if (target.id === 'done-btn') {
      toggleDone(!Store.getTask(id).done);
      $('#done-btn')?.focus();
    }
    if (target.dataset.action === 'sub-remove') {
      Store.removeSubtask(id, target.closest('li').dataset.sub);
      render();
    }
    if (target.id === 'show-sub-form') {
      $('#sub-form').hidden = false;
      target.hidden = true;
      $('#new-sub').focus();
    }
    if (target.id === 'delete-btn') {
      const task = Store.getTask(id);
      if (!(await UI.confirmDeleteTask(task))) return;
      const removed = Store.deleteTask(id);
      // ส่งงานที่ลบไปหน้ารายการ เพื่อให้กด "เลิกทำ" ได้ที่นั่น
      UI.setFlash({ message: t('toast.deleted', 'ลบงานแล้ว'), deletedTask: removed });
      location.replace('tasks.html');
    }
  });

  main.addEventListener('submit', (e) => {
    if (e.target.id !== 'sub-form') return;
    e.preventDefault();
    const input = $('#new-sub');
    const title = input.value.trim();
    if (!title) { input.focus(); return; }
    Store.addSubtask(id, title);
    render();
    // เปิดช่องค้างไว้ให้เพิ่มต่อได้เร็ว
    $('#sub-form').hidden = false;
    $('#show-sub-form').hidden = true;
    $('#new-sub').focus();
  });

  render();
  UI.showFlash(render);
  window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });
})();

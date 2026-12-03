/* หน้าจอ 7: การแจ้งเตือน — แบ่งกลุ่ม วันนี้/เมื่อวาน/ก่อนหน้า + ปุ่มลัด ดูงาน/เลื่อนเวลา/เสร็จแล้ว */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, esc } = UI;
  const main = $('#main');

  function titleOf(n) {
    if (n.type === 'soon') return t('notif.soon', 'ใกล้ครบกำหนด{rel}', { rel: UI.fmtRelative(n.due) });
    if (n.type === 'overdue') return t('notif.overdue', 'เกินกำหนด');
    if (n.title === 'recurringCreated') return t('notif.recurringCreated', 'งานที่ทำซ้ำถูกสร้างใหม่');
    return n.title;
  }

  function card(n) {
    const task = Store.getTask(n.taskId);
    const meta = [esc(n.taskTitle || '')];
    if (task?.due) meta.push(esc(UI.fmtDue(task.due)));
    if (!task) meta.push(esc(t('notif.deleted', '(งานถูกลบแล้ว)')));
    const actionable = task && !task.done && (n.type === 'soon' || n.type === 'overdue');

    return `
      <li class="notif${n.read ? '' : ' unread'}" data-key="${esc(n.key)}" data-task="${esc(n.taskId)}">
        <span class="ndot ${n.type}" aria-hidden="true"></span>
        <div class="notif-body">
          <p class="notif-title">${esc(titleOf(n))}${n.read ? '' : ` <span class="new-pill">${esc(t('notif.new', 'ใหม่'))}</span>`}</p>
          <p class="notif-meta">${meta.join(' | ')}</p>
          <div class="notif-actions">
            ${task ? `<button type="button" class="chip-btn" data-act="view">${esc(t('notif.view', 'ดูงาน'))}</button>` : ''}
            ${actionable ? `<button type="button" class="chip-btn" data-act="snooze">${esc(t('notif.snooze', 'เลื่อนเวลา'))}</button>` : ''}
            ${actionable && n.type === 'soon' ? `<button type="button" class="chip-btn" data-act="done">${esc(t('notif.done', 'เสร็จแล้ว'))}</button>` : ''}
          </div>
        </div>
      </li>`;
  }

  function groupOf(n) {
    const diff = UI.dayDiff(new Date(n.time));
    if (diff === 0) return 'today';
    if (diff === -1) return 'yesterday';
    return 'earlier';
  }

  function render() {
    const u = Store.currentUser();
    const list = Store.notifications();
    const groups = { today: [], yesterday: [], earlier: [] };
    list.forEach((n) => groups[groupOf(n)].push(n));
    const labels = {
      today: t('notif.today', 'วันนี้'),
      yesterday: t('notif.yesterday', 'เมื่อวาน'),
      earlier: t('notif.earlier', 'ก่อนหน้า'),
    };

    const offBar = u.settings.notify ? '' : `
      <div class="notice-bar">${UI.icon('bell', 18)}<span>${esc(t('notif.off', 'การแจ้งเตือนปิดอยู่'))}</span>
        <a href="settings.html">${esc(t('notif.turnOn', 'เปิดได้ที่ตั้งค่า'))}</a></div>`;

    main.innerHTML = offBar + (list.length
      ? Object.entries(groups).filter(([, arr]) => arr.length).map(([k, arr]) => `
          <section class="notif-group" aria-labelledby="g-${k}">
            <h2 id="g-${k}">${esc(labels[k])}</h2>
            <ul class="notif-list">${arr.map(card).join('')}</ul>
          </section>`).join('') + `<p class="end-note">${esc(t('notif.end', 'ไม่มีการแจ้งเตือนเพิ่มเติม'))}</p>`
      : `<ul>${UI.emptyState(t('notif.empty', 'ไม่มีการแจ้งเตือน'), '', 'bell')}</ul>`);

    $('#read-all').disabled = !list.some((n) => !n.read);
    UI.renderNav('notifications');
  }

  main.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const li = btn.closest('.notif');
    const { key, task: taskId } = li.dataset;
    Store.markRead(key);

    if (btn.dataset.act === 'view') {
      location.href = `task-detail.html?id=${encodeURIComponent(taskId)}`;
      return;
    }
    if (btn.dataset.act === 'snooze') {
      const saved = await UI.rescheduleDialog(Store.getTask(taskId));
      if (saved) UI.toast(t('toast.rescheduled', 'เลื่อนเวลาแล้ว'), { type: 'success' });
      render();
      return;
    }
    if (btn.dataset.act === 'done') {
      UI.toggleDone(taskId, true, render);
    }
  });

  $('#read-all').addEventListener('click', () => { Store.markAllRead(); render(); });

  render();
  setInterval(render, 60000);
})();

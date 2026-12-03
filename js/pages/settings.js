/* หน้าจอ 9: ตั้งค่าและบัญชี (FR-04, NFR-03, NFR-05, NFR-06, NFR-07) */
(() => {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, esc, icon } = UI;

  UI.renderNav('settings');
  ['#chev1', '#chev2', '#chev3'].forEach((s) => { $(s).innerHTML = icon('chevron', 18); });

  /* ---------- โปรไฟล์ ---------- */
  $('#avatar').textContent = UI.initials(user.name);
  $('#profile-name').textContent = user.name;
  $('#profile-email').textContent = user.email;

  function renderBackup() {
    const u = Store.currentUser();
    const when = u.lastBackup ? UI.fmtDue(u.lastBackup) : t('set.never', 'ยังไม่เคย');
    $('#backup-value').innerHTML = `${esc(t('set.lastBackup', 'ล่าสุด {when}', { when }))} ${icon('chevron', 18)}`;
  }
  renderBackup();

  /* ---------- การตั้งค่าการใช้งาน (บันทึกทันทีที่เปลี่ยน) ---------- */
  const s = user.settings;
  $('#s-notify').checked = s.notify;
  $('#s-reminder').value = s.defaultReminder;
  $('#s-lang').value = s.lang;
  $('#s-font').value = s.fontSize;

  const saved = () => UI.toast(t('set.saved', 'บันทึกการตั้งค่าแล้ว'), { type: 'success', duration: 1800 });

  $('#s-notify').addEventListener('change', (e) => {
    Store.updateSettings({ notify: e.target.checked });
    UI.renderNav('settings'); // ซ่อน/แสดงตัวเลขบนไอคอนแจ้งเตือน
    saved();
  });
  $('#s-reminder').addEventListener('change', (e) => { Store.updateSettings({ defaultReminder: e.target.value }); saved(); });
  $('#s-font').addEventListener('change', (e) => {
    Store.updateSettings({ fontSize: e.target.value });
    document.documentElement.dataset.font = e.target.value; // เห็นผลทันที
    saved();
  });
  $('#s-lang').addEventListener('change', (e) => {
    Store.updateSettings({ lang: e.target.value });
    localStorage.setItem('taskmate:lang', e.target.value);
    location.reload(); // โหลดใหม่เพื่อแปลทั้งหน้า
  });

  /* ---------- เปลี่ยนรหัสผ่าน ---------- */
  $('#change-pw').addEventListener('click', async () => {
    const ok = await UI.dialog({
      title: t('set.changePw', 'เปลี่ยนรหัสผ่าน'),
      confirmText: t('common.save', 'บันทึก'),
      html: `
        <div class="form-alert" role="alert" id="pw-alert"></div>
        <div class="field"><label for="pw-old">${esc(t('set.pwCurrent', 'รหัสผ่านปัจจุบัน'))}</label>
          <input type="password" id="pw-old" name="old" autocomplete="current-password"></div>
        <div class="field"><label for="pw-new">${esc(t('set.pwNew', 'รหัสผ่านใหม่'))}</label>
          <input type="password" id="pw-new" name="pw" autocomplete="new-password">
          <p class="field-hint">${esc(t('auth.pwHint', 'อย่างน้อย 8 ตัวอักษร มีทั้งตัวอักษรและตัวเลข'))}</p></div>
        <div class="field"><label for="pw-confirm">${esc(t('set.pwConfirm', 'ยืนยันรหัสผ่านใหม่'))}</label>
          <input type="password" id="pw-confirm" name="confirm" autocomplete="new-password"></div>`,
      onConfirm: async (f) => {
        const valid = Validator.validateAll(f, {
          old: [{ rule: 'required' }],
          pw: [{ rule: 'required' }, { rule: 'minLength', arg: 8 }, { rule: 'password' }],
          confirm: [{ rule: 'required' }, { test: (v, form) => v === form.elements.pw.value, msg: t('v.match', 'รหัสผ่านไม่ตรงกัน') }],
        });
        if (!valid) return false;
        if (!(await Store.changePassword(f.elements.old.value, f.elements.pw.value))) {
          $('#pw-alert').textContent = t('set.pwWrong', 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
          f.elements.old.focus();
          return false;
        }
        return true;
      },
    });
    if (ok) UI.toast(t('set.pwChanged', 'เปลี่ยนรหัสผ่านแล้ว'), { type: 'success' });
  });

  /* ---------- สำรองข้อมูล: ดาวน์โหลดไฟล์ JSON (NFR-05) ---------- */
  $('#backup').addEventListener('click', () => {
    const data = Store.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `taskmate-backup-${data.exportedAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    renderBackup();
    UI.toast(t('set.backedUp', 'ดาวน์โหลดไฟล์สำรองแล้ว'), { type: 'success' });
  });

  /* ---------- รีเซ็ตข้อมูลตัวอย่าง (ใช้ตอนทดสอบ) ---------- */
  $('#reset-demo').addEventListener('click', async () => {
    const ok = await UI.confirm({
      title: t('set.reset', 'รีเซ็ตข้อมูลตัวอย่าง'),
      html: `<p>${esc(t('set.resetMsg', 'ข้อมูลทั้งหมดในเบราว์เซอร์นี้จะถูกแทนที่ด้วยข้อมูลตัวอย่าง และจะออกจากระบบ'))}</p>`,
      danger: true,
    });
    if (!ok) return;
    await Store.resetDemo();
    sessionStorage.clear();
    location.replace('index.html');
  });

  /* ---------- ออกจากระบบ ---------- */
  $('#logout').addEventListener('click', async () => {
    const ok = await UI.confirm({ title: t('set.confirmLogout', 'ออกจากระบบ?'), confirmText: t('set.logout', 'ออกจากระบบ') });
    if (!ok) return;
    Store.logout();
    sessionStorage.clear();
    location.replace('index.html');
  });

  /* ---------- ลบบัญชี: ยืนยันด้วยรหัสผ่าน (NFR-07) ---------- */
  $('#delete-account').addEventListener('click', async () => {
    const ok = await UI.dialog({
      title: t('set.deleteAccount', 'ลบบัญชีและข้อมูลทั้งหมด'),
      confirmText: t('common.delete', 'ลบ'),
      danger: true,
      html: `
        <p>${esc(t('set.deleteMsg', 'บัญชี งาน และหมวดหมู่ทั้งหมดจะถูกลบถาวร ไม่สามารถกู้คืนได้ กรุณาใส่รหัสผ่านเพื่อยืนยัน'))}</p>
        <div class="form-alert" role="alert" id="del-alert"></div>
        <div class="field"><label for="del-pw">${esc(t('auth.password', 'รหัสผ่าน'))}</label>
          <input type="password" id="del-pw" name="pw" autocomplete="current-password"></div>`,
      onConfirm: async (f) => {
        if (!Validator.validateAll(f, { pw: [{ rule: 'required' }] })) return false;
        if (!(await Store.deleteAccount(f.elements.pw.value))) {
          $('#del-alert').textContent = t('auth.invalid', 'รหัสผ่านไม่ถูกต้อง');
          return false;
        }
        return true;
      },
    });
    if (!ok) return;
    sessionStorage.clear();
    location.replace('index.html');
  });

  UI.showFlash();
})();

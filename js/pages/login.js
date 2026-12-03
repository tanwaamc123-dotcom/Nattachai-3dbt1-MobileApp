/* หน้าจอ 1: เข้าสู่ระบบ / สมัครสมาชิก (US-06, NFR-03) */
(() => {
  const { $, $$, icon, toast } = UI;

  // ล็อกอินอยู่แล้ว → ไปหน้าหลักเลย
  if (Store.currentUser()) {
    location.replace('dashboard.html');
    return;
  }
  applyI18n();

  /* ---------- สลับแท็บ (รองรับลูกศรซ้าย/ขวาบนคีย์บอร์ด) ---------- */
  const tabs = { login: $('#tab-login'), register: $('#tab-register') };
  const panels = { login: $('#login-form'), register: $('#register-form') };
  function selectTab(name, focus = false) {
    for (const k of Object.keys(tabs)) {
      const on = k === name;
      tabs[k].setAttribute('aria-selected', on);
      tabs[k].tabIndex = on ? 0 : -1;
      panels[k].hidden = !on;
    }
    if (focus) tabs[name].focus();
    $('input', panels[name]).focus();
  }
  tabs.login.addEventListener('click', () => selectTab('login'));
  tabs.register.addEventListener('click', () => selectTab('register'));
  $('.tabs-auth').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      selectTab(tabs.login.getAttribute('aria-selected') === 'true' ? 'register' : 'login', true);
    }
  });
  if (location.hash === '#register') selectTab('register');

  /* ---------- ปุ่ม แสดง/ซ่อน รหัสผ่าน ---------- */
  $$('.toggle-pw').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.getAttribute('aria-controls'));
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', show);
      btn.textContent = show ? t('auth.hide', 'ซ่อน') : t('auth.show', 'แสดง');
    });
  });

  /* ---------- เข้าสู่ระบบ ----------
   * จำกัดการลองผิด 5 ครั้ง → ล็อก 30 วินาที (ลดการเดารหัสผ่าน) */
  const loginAlert = $('#login-alert');
  let fails = 0, lockedUntil = 0;

  Validator.attach(panels.login, {
    email: [{ rule: 'required', msg: t('v.required', 'กรุณากรอกอีเมล') }, { rule: 'email' }],
    password: [{ rule: 'required', msg: t('v.required', 'กรุณากรอกรหัสผ่าน') }],
  }, async (form) => {
    loginAlert.textContent = '';
    const wait = Math.ceil((lockedUntil - Date.now()) / 1000);
    if (wait > 0) {
      loginAlert.textContent = t('auth.locked', 'ลองผิดหลายครั้งเกินไป กรุณารอ {s} วินาที', { s: wait });
      return;
    }
    const btn = $('[type=submit]', form);
    btn.disabled = true;
    const user = await Store.login(form.email.value, form.password.value);
    btn.disabled = false;
    if (!user) {
      fails++;
      if (fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; }
      // ไม่บอกว่าผิดที่อีเมลหรือรหัสผ่าน เพื่อไม่ให้รู้ว่ามีบัญชีนี้หรือไม่
      loginAlert.innerHTML = `${icon('alert', 18)}<span>${UI.esc(t('auth.invalid', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'))}</span>`;
      form.password.value = '';
      form.password.focus();
      return;
    }
    UI.setFlash({ message: t('auth.welcome', 'ยินดีต้อนรับ {name}', { name: user.name }) });
    location.href = 'dashboard.html';
  });

  /* ---------- สมัครสมาชิก ---------- */
  const regAlert = $('#register-alert');
  Validator.attach(panels.register, {
    name: [{ rule: 'required', msg: t('v.required', 'กรุณากรอกชื่อ') }, { rule: 'minLength', arg: 2 }, { rule: 'maxLength', arg: 60 }],
    email: [{ rule: 'required', msg: t('v.required', 'กรุณากรอกอีเมล') }, { rule: 'email' }],
    password: [{ rule: 'required', msg: t('v.required', 'กรุณาตั้งรหัสผ่าน') }, { rule: 'minLength', arg: 8 }, { rule: 'password' }],
    confirm: [
      { rule: 'required', msg: t('v.required', 'กรุณายืนยันรหัสผ่าน') },
      { test: (v, f) => v === f.password.value, msg: t('v.match', 'รหัสผ่านไม่ตรงกัน') },
    ],
  }, async (form) => {
    if (form.getAttribute('action')) { form.submit(); return; } // โหมด PHP (ลบ action = โหมด localStorage)
    regAlert.textContent = '';
    const res = await Store.register({ name: form.elements.name.value, email: form.email.value, password: form.password.value });
    if (!res.ok) {
      regAlert.innerHTML = `${icon('alert', 18)}<span>${UI.esc(t('auth.emailTaken', 'อีเมลนี้ถูกใช้สมัครแล้ว'))}</span>`;
      form.email.focus();
      return;
    }
    UI.setFlash({ message: t('auth.welcome', 'ยินดีต้อนรับ {name}', { name: res.user.name }) });
    location.href = 'dashboard.html';
  });

  /* ---------- ปุ่มอื่น ๆ ---------- */
  $('#forgot-btn').addEventListener('click', () => toast(t('auth.soon', 'ฟังก์ชันลืมรหัสผ่านจะเปิดในเวอร์ชันถัดไป')));
  $('#google-btn').addEventListener('click', () => toast(t('auth.outOfScope', 'การเข้าสู่ระบบด้วย Google ยังไม่อยู่ในขอบเขตเวอร์ชันแรก')));

  // บัญชีทดลอง: กรอกให้อัตโนมัติจากข้อมูลจำลอง (ไม่แสดงรหัสผ่านบนจอ)
  $('#demo-email').textContent = Seed.DEMO.email;
  $('#demo-btn').addEventListener('click', () => {
    selectTab('login');
    panels.login.email.value = Seed.DEMO.email;
    panels.login.password.value = Seed.DEMO.password;
    $('[type=submit]', panels.login).focus();
  });

  // ข้อความความปลอดภัยตามสถานะการเชื่อมต่อจริง
  const https = location.protocol === 'https:';
  $('#secure-note').innerHTML = `${icon(https ? 'lock' : 'alert', 16)}<span>${UI.esc(https
    ? t('auth.https', 'เชื่อมต่อแบบเข้ารหัส (HTTPS)')
    : t('auth.nohttps', 'โหมดพัฒนา: ยังไม่ได้ใช้ HTTPS'))}</span>`;
})();

/* =========================================================
 * validation.js — ตรวจสอบฟอร์ม (Form Validation)
 * ---------------------------------------------------------
 * ใช้แบบ "schema": บอกว่าแต่ละช่องมีกฎอะไรบ้าง
 *
 *   Validator.attach(form, {
 *     email:    [{ rule: 'required' }, { rule: 'email' }],
 *     password: [{ rule: 'minLength', arg: 8 }],
 *     confirm:  [{ test: (v, f) => v === f.password.value, msg: 'ไม่ตรงกัน' }],
 *   }, (form) => { ... ส่งข้อมูล ... });
 *
 * พฤติกรรม (UX):
 *  - ตรวจเมื่อออกจากช่อง (blur) → ไม่เตือนระหว่างที่ผู้ใช้ยังพิมพ์ไม่เสร็จ
 *  - หลังเคยผิดแล้ว ตรวจใหม่ทุกครั้งที่พิมพ์ → ข้อความผิดหายทันทีเมื่อแก้ถูก
 *  - กดส่ง → ตรวจทุกช่อง แล้วย้ายโฟกัสไปช่องแรกที่ผิด
 *  - ผูก aria-invalid / aria-describedby ให้ screen reader อ่านข้อความผิดได้
 * ========================================================= */
const Validator = (() => {
  const RULES = {
    required: (v) => v.trim() !== '' || t('v.required', 'กรุณากรอกข้อมูลช่องนี้'),
    email: (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || t('v.email', 'รูปแบบอีเมลไม่ถูกต้อง'),
    minLength: (v, n) => !v || v.length >= n || t('v.min', 'ต้องมีอย่างน้อย {n} ตัวอักษร', { n }),
    maxLength: (v, n) => v.length <= n || t('v.max', 'ต้องไม่เกิน {n} ตัวอักษร', { n }),
    password: (v) => !v || (/[A-Za-z]/.test(v) && /\d/.test(v)) || t('v.password', 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข'),
  };

  const isGroup = (el) => typeof RadioNodeList !== 'undefined' && el instanceof RadioNodeList;

  /** องค์ประกอบที่ใช้แสดงสถานะผิด (ช่อง input หรือ fieldset ของกลุ่ม radio) */
  function targetOf(el) {
    return isGroup(el) ? el[0].closest('fieldset') || el[0] : el;
  }

  function errorElFor(form, name) {
    const el = form.elements[name];
    const target = targetOf(el);
    const wrap = target.closest('.field') || target;
    let err = wrap.querySelector(`.field-error[data-for="${name}"]`);
    if (!err) {
      err = document.createElement('p');
      err.className = 'field-error';
      err.dataset.for = name;
      err.id = `err-${form.id || 'f'}-${name}`;
      wrap.appendChild(err);
    }
    return err;
  }

  /** ตรวจช่องเดียว คืน true ถ้าผ่าน */
  function validateField(form, name, schema) {
    const el = form.elements[name];
    if (!el) return true;
    const value = String(el.value ?? '');
    let message = '';
    for (const r of schema[name] || []) {
      const res = r.test ? (r.test(value, form) || r.msg) : RULES[r.rule](value, r.arg, form);
      if (res !== true) { message = r.msg || res; break; }
    }
    const target = targetOf(el);
    const err = errorElFor(form, name);
    err.textContent = message;
    if (message) {
      target.setAttribute('aria-invalid', 'true');
      const ids = new Set((target.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
      ids.add(err.id);
      target.setAttribute('aria-describedby', [...ids].join(' '));
    } else {
      target.removeAttribute('aria-invalid');
    }
    return !message;
  }

  /** ตรวจทุกช่อง โฟกัสช่องแรกที่ผิด */
  function validateAll(form, schema) {
    let firstBad = null;
    for (const name of Object.keys(schema)) {
      if (!validateField(form, name, schema) && !firstBad) firstBad = form.elements[name];
    }
    if (firstBad) {
      const f = isGroup(firstBad) ? firstBad[0] : firstBad;
      f.focus();
      return false;
    }
    return true;
  }

  function attach(form, schema, onValid) {
    form.setAttribute('novalidate', '');
    const touched = new Set();
    const nameOf = (el) => (el && el.name && schema[el.name] ? el.name : null);

    form.addEventListener('focusout', (e) => {
      const n = nameOf(e.target);
      if (!n) return;
      // ไม่เตือน "ช่องว่าง" ถ้าผู้ใช้แค่กดผ่านโดยยังไม่ได้พิมพ์อะไร
      if (!touched.has(n) && !String(e.target.value).trim()) return;
      touched.add(n);
      validateField(form, n, schema);
    });
    const revalidate = (e) => {
      const n = nameOf(e.target);
      if (n && touched.has(n)) validateField(form, n, schema);
    };
    form.addEventListener('input', revalidate);
    form.addEventListener('change', (e) => {
      const n = nameOf(e.target);
      if (n && e.target.type === 'radio') touched.add(n); // radio: ตรวจทันทีที่เลือก
      revalidate(e);
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      Object.keys(schema).forEach((n) => touched.add(n));
      if (validateAll(form, schema)) onValid(form);
    });

    return {
      validateField: (n) => { touched.add(n); return validateField(form, n, schema); },
      isTouched: (n) => touched.has(n),
      reset: () => {
        touched.clear();
        form.querySelectorAll('.field-error').forEach((e) => { e.textContent = ''; });
        form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
      },
    };
  }

  return { attach, validateAll, validateField, RULES };
})();

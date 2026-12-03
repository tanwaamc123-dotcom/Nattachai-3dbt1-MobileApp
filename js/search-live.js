/* search-live.js — ค้นหาทันทีระหว่างพิมพ์ (หน้า php/search.php)
 * ถ้า JavaScript ไม่ทำงาน หน้านี้ยังใช้ได้ด้วยปุ่ม "ค้นหา" (ฟอร์ม GET ปกติ) */
(() => {
  const form = document.getElementById('search-form');
  const input = document.getElementById('q');
  const box = document.getElementById('results');
  if (!form || !input || !box) return;

  let timer;
  let lastRequest = 0;

  async function run() {
    const id = ++lastRequest;                       // กันผลลัพธ์เก่ามาทับผลใหม่
    const q = input.value;
    try {
      const res = await fetch(`search.php?partial=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'text/html' } });
      if (!res.ok || id !== lastRequest) return;
      box.innerHTML = await res.text();             // HTML นี้ escape มาจาก PHP แล้ว
      history.replaceState(null, '', q ? `?q=${encodeURIComponent(q)}` : 'search.php');
    } catch (_) { /* ออฟไลน์/ผิดพลาด: คงผลเดิมไว้ ผู้ใช้ยังกด "ค้นหา" ได้ */ }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(run, 200);                   // หน่วงเล็กน้อย ไม่ยิงทุกตัวอักษร
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); run(); });
})();

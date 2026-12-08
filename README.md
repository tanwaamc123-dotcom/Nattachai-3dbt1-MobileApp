# TaskMate — Frontend Prototype

ระบบจัดการงานส่วนตัว (Mobile-first Web App) พัฒนาจาก `docs/Nattachai-Requirements.md`, `docs/DESIGN-2.md` และ `docs/Wireframe.pdf`
ใช้ HTML + CSS + Vanilla JavaScript + **Vanilla PHP + PDO + MySQL/MariaDB** (ไม่มี framework, ไม่ต้อง build)
ฟอร์มเพิ่มงาน/หมวดหมู่บันทึกลงฐานข้อมูล `taskmate` และหน้า `php/search.php` แสดงรายการจากฐานข้อมูล (หน้าอื่นยังใช้ localStorage) — วิธีติดตั้งและผลทดสอบดู `Report-2-Nattachai-Database.md`

## โครงสร้างไฟล์

```
Nattachai-3dbt1-MobileApp/
├── index.html            หน้าจอ 1  เข้าสู่ระบบ / สมัครสมาชิก
├── dashboard.html        หน้าจอ 2  หน้าหลัก (Dashboard)
├── tasks.html            หน้าจอ 3  งานทั้งหมด  + หน้าจอ 6 ตัวกรอง (Bottom Sheet)
├── task-form.html        หน้าจอ 4  เพิ่มงาน / แก้ไขงาน (?id=...)
├── task-detail.html      หน้าจอ 5  รายละเอียดงาน (?id=...)
├── notifications.html    หน้าจอ 7  การแจ้งเตือน
├── categories.html       หน้าจอ 8  จัดการหมวดหมู่
├── settings.html         หน้าจอ 9  ตั้งค่าและบัญชี
├── css/
│   └── style.css         Design tokens + components + responsive (mobile-first)
├── js/
│   ├── data.js           ข้อมูลจำลอง (seed) + บัญชีทดลอง
│   ├── store.js          ชั้นข้อมูล (แทน Backend): CRUD, auth, กฎทางธุรกิจ
│   ├── i18n.js           ภาษาไทย/อังกฤษ
│   ├── ui.js             ส่วนกลาง: navigation, การ์ดงาน, toast, dialog, swipe, offline
│   ├── validation.js     ตัวตรวจฟอร์มแบบ schema
│   └── pages/            สคริปต์เฉพาะแต่ละหน้า (1 ไฟล์ต่อ 1 หน้า)
├── php/
│   ├── handle-task.php / handle-register.php / handle-category.php   รับและตรวจฟอร์มฝั่ง Server
│   ├── search.php        ค้นหางานจาก PHP Array (ค้นบางส่วนของชื่อได้)
│   ├── data/tasks.php    ข้อมูลตัวอย่าง (PHP Array)
│   └── includes/helpers.php   ฟังก์ชันร่วม: e() = htmlspecialchars, ตัวตรวจข้อมูล
├── js/search-live.js     ค้นหาทันทีระหว่างพิมพ์ (หน้า search.php)
├── Report-1-Nattachai.md รายงานการเพิ่มระบบค้นหา
└── docs/                 เอกสาร Requirements / Design / Wireframe
```

ลำดับโหลดสคริปต์ทุกหน้า: `data.js → store.js → i18n.js → ui.js → validation.js → pages/<หน้า>.js`

## วิธีรัน

**XAMPP:** เปิด Apache ใน XAMPP Control Panel แล้วเข้า
`http://localhost/Nattachai-3dbt1-MobileApp/`

**หรือไม่ใช้ Apache (PHP built-in server):**
```bash
cd /Applications/XAMPP/xamppfiles/htdocs/Nattachai-3dbt1-MobileApp && /Applications/XAMPP/xamppfiles/bin/php -S 127.0.0.1:8080
```
แล้วเข้า `http://localhost:8080/`

เข้าสู่ระบบด้วยปุ่ม **"กรอกบัญชีทดลอง"** ในหน้าแรก (บัญชีอยู่ใน `js/data.js` → `Seed.DEMO`)
หรือสมัครบัญชีใหม่ได้เลย ต้องการเริ่มข้อมูลใหม่: ตั้งค่า → **รีเซ็ตข้อมูลตัวอย่าง**

## ฟีเจอร์ที่ใช้ PHP

| หน้า | ไฟล์ PHP | การตรวจฝั่ง Server |
|---|---|---|
| เพิ่ม/แก้ไขงาน | `php/handle-task.php` | ชื่อ ≤100 ตัวอักษร, วันที่/เวลาถูกต้องและอยู่ในปี 2000–2100, ห้ามอดีต (ตอนเพิ่ม), ตัวเลือกต้องอยู่ในรายการ, งานย่อย ≤20 และห้ามซ้ำ |
| สมัครสมาชิก | `php/handle-register.php` | อีเมล, รหัสผ่าน ≥8 ตัวมีตัวอักษรและตัวเลข, รหัสผ่านตรงกัน (ไม่แสดงรหัสผ่านกลับ) |
| เพิ่มหมวดหมู่ | `php/handle-category.php` | ชื่อ ≤30 ตัวอักษร, สีต้องเป็น 1 ใน 6 สีที่กำหนด |
| ค้นหา | `php/search.php?q=...` | ค้นจากชื่อ ไม่ต้องพิมพ์ครบคำ ไม่สนตัวพิมพ์ ใส่หลายคำ = ต้องตรงทุกคำ |

ข้อมูลที่ส่งมาแสดงผ่าน `htmlspecialchars` เสมอ และทุกหน้าผลลัพธ์ระบุว่า **ยังไม่ได้บันทึกลงที่ใด**
ถ้าต้องการให้ฟอร์มกลับไปทำงานแบบ localStorage เดิม ให้ลบ `action="php/..."` ออกจาก `<form>` นั้น

## การทำงานร่วมกันด้วย Git
- สาขาหลักคือ `main` ไฟล์ที่ไม่ควรเก็บ (ไฟล์ระบบ, `.env`, key, log, zip) อยู่ใน `.gitignore`
- ห้าม commit รหัสผ่านหรือไฟล์ลับ บัญชีใน `js/data.js` (`Seed.DEMO`) เป็นข้อมูลทดสอบสำหรับเดโมเท่านั้น
- ดูประวัติ: `git log --oneline` / ดูรายละเอียด: `git show <hash>`

## ข้อจำกัดของ Prototype
- ข้อมูลอยู่ใน localStorage ของเบราว์เซอร์เครื่องนั้นเท่านั้น
- รหัสผ่าน hash ด้วย SHA-256 ฝั่งเบราว์เซอร์เพื่อจำลองเท่านั้น ระบบจริงต้อง hash ที่ Server ด้วย bcrypt และใช้ HTTPS (NFR-03)
- ข้อมูลที่ PHP ค้นหา/รับ ไม่ได้ถูกบันทึกและไม่ซิงก์กับ localStorage จนกว่าจะมีที่เก็บข้อมูลฝั่ง Server
- การแจ้งเตือนแสดงในหน้า "แจ้งเตือน" เท่านั้น (ยังไม่ส่ง Web Push/อีเมล)
- ลืมรหัสผ่าน / Google Login แสดงตาม Wireframe แต่ยังไม่เปิดใช้ (DESIGN.md 6.4)

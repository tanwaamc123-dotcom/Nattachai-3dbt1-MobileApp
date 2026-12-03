# TaskMate — Frontend Prototype

ระบบจัดการงานส่วนตัว (Mobile-first Web App) พัฒนาจาก `docs/Nattachai-Requirements.md`, `docs/DESIGN-2.md` และ `docs/Wireframe.pdf`
ใช้ HTML + CSS + JavaScript ล้วน (ไม่มี framework, ไม่ต้อง build) และใช้ **ข้อมูลจำลองใน localStorage แทน Database**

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
└── docs/                 เอกสาร Requirements / Design / Wireframe
```

ลำดับโหลดสคริปต์ทุกหน้า: `data.js → store.js → i18n.js → ui.js → validation.js → pages/<หน้า>.js`

## วิธีรัน

**XAMPP:** เปิด Apache ใน XAMPP Control Panel แล้วเข้า
`http://localhost/Nattachai-3dbt1-MobileApp/`

**หรือไม่ใช้ XAMPP:**
```bash
cd /Applications/XAMPP/xamppfiles/htdocs/Nattachai-3dbt1-MobileApp && python3 -m http.server 8080
```
แล้วเข้า `http://localhost:8080/`

เข้าสู่ระบบด้วยปุ่ม **"กรอกบัญชีทดลอง"** ในหน้าแรก (บัญชีอยู่ใน `js/data.js` → `Seed.DEMO`)
หรือสมัครบัญชีใหม่ได้เลย ต้องการเริ่มข้อมูลใหม่: ตั้งค่า → **รีเซ็ตข้อมูลตัวอย่าง**

## ข้อจำกัดของ Prototype
- ข้อมูลอยู่ใน localStorage ของเบราว์เซอร์เครื่องนั้นเท่านั้น
- รหัสผ่าน hash ด้วย SHA-256 ฝั่งเบราว์เซอร์เพื่อจำลองเท่านั้น ระบบจริงต้อง hash ที่ Server ด้วย bcrypt และใช้ HTTPS (NFR-03)
- การแจ้งเตือนแสดงในหน้า "แจ้งเตือน" เท่านั้น (ยังไม่ส่ง Web Push/อีเมล)
- ลืมรหัสผ่าน / Google Login แสดงตาม Wireframe แต่ยังไม่เปิดใช้ (DESIGN.md 6.4)

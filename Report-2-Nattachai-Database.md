# Report-2: เชื่อมต่อฐานข้อมูล MySQL/MariaDB ด้วย PDO

**โปรเจกต์:** TaskMate (HTML + CSS + Vanilla JS + Vanilla PHP บน XAMPP, ไม่ใช้ Framework)
**วันที่:** 8 ธันวาคม 2569 • **สภาพแวดล้อมทดสอบ:** XAMPP — PHP 8.2.4, MariaDB 10.4.28 (macOS)

---

## Phase 1 — วิเคราะห์โครงสร้างโปรเจกต์เดิม

| ส่วน | สภาพเดิม |
|---|---|
| หน้า HTML 8 หน้า | ทำงานกับ `localStorage` ผ่าน `js/store.js` (ข้อมูลจำลองใน `js/data.js`) |
| ฟอร์มที่ส่งไป PHP | `task-form.html` → `php/handle-task.php`, `categories.html` → `php/handle-category.php`, `index.html` (สมัครสมาชิก) → `php/handle-register.php` |
| ผลของฟอร์ม PHP | ตรวจข้อมูลแล้ว **แสดงผลเท่านั้น ไม่บันทึก** (`not_saved_notice()`) |
| หน้ารายการฝั่ง PHP | `php/search.php` อ่าน **PHP Array** จาก `php/data/tasks.php` |
| ฟังก์ชันร่วม | `php/includes/helpers.php` มี `e()` (htmlspecialchars), ตัวตรวจวันที่/เวลา/ความยาว |

## Phase 1 — วิเคราะห์ Database Schema (`database/schema.sql`)

- 5 ตาราง: `users`, `categories`, `tasks`, `subtasks`, `notifications` — InnoDB, `utf8mb4_unicode_ci`
- ENUM ของ `priority / reminder / repeat_rule` ตรงกับ whitelist ใน PHP เดิม
- CHECK: สีหมวดต้องเป็น 1 ใน 6 สี, งานทำซ้ำต้องมี `due_at`, ชื่องานห้ามว่าง
- UNIQUE `(user_id, name)` ของหมวด และ `(task_id, title)` ของงานย่อย (ไม่สนตัวพิมพ์)
- ข้อมูลทดสอบ: ผู้ใช้ 2 คน, หมวด 5, งาน 15, งานย่อย 9, แจ้งเตือน 4

## Phase 1 — ความสอดคล้องกับ Requirements

| รายการ | ผล |
|---|---|
| FR-01 เพิ่มงาน | ✅ บันทึกลง `tasks` + `subtasks` แล้ว (แก้ไข/ลบ = นอกขอบเขตสัปดาห์นี้) |
| FR-02 ความสำคัญ / FR-04 กำหนดส่ง+เตือน / FR-09 ทำซ้ำ | ✅ บันทึกค่าลงคอลัมน์ที่ตรงกัน |
| FR-03 หมวดหมู่ | ✅ เพิ่มหมวดลง `categories` และเลือกในฟอร์มงานได้ |
| FR-06 ค้นหา | ✅ ค้นจากฐานข้อมูลจริง |
| FR-07 งานย่อย | ✅ บันทึกพร้อมงานใน Transaction เดียว |
| NFR-03 Login / แยกข้อมูลผู้ใช้ | ⚠️ **ยังไม่ทำ Login** (ตามข้อกำหนด) ใช้ `app_user_id = 1` ชั่วคราว แต่ทุกคำสั่งกรองด้วย `user_id` แล้ว |

### สิ่งที่ต้องตรวจสอบเพิ่มเติม (ข้อมูลไม่ครบ)
1. **ผู้ใช้ปัจจุบัน** — ไม่มี Login จึงผูกทุกอย่างกับผู้ใช้ id 1 (`demo@taskmate.test`) เมื่อทำ Login ให้เปลี่ยน `current_user_id()` ไปอ่าน `$_SESSION`
2. **หน้า HTML อื่น** (`tasks.html`, `dashboard.html`, `categories.html` ฯลฯ) ยังอ่าน `localStorage` อยู่ — ไม่ได้แปลง เพราะต้องเขียน API + JS ใหม่เกือบทั้งหมด (เกินงานสัปดาห์นี้) หน้ารายการจากฐานข้อมูลคือ `php/search.php`
3. **ฟอร์มสมัครสมาชิก** ไม่ได้บันทึกลง `users` เพราะเป็นส่วนของ Authentication (นอกขอบเขต)
4. **CSRF token** — ยังไม่มี ควรเพิ่มพร้อมระบบ Login/Session
5. **บัญชีฐานข้อมูล** — ใช้ `root` ไม่มีรหัสผ่าน (ค่าเริ่มต้น XAMPP) เหมาะกับเครื่องพัฒนาเท่านั้น ระบบจริงควรสร้าง user เฉพาะที่มีสิทธิ์แค่ `SELECT, INSERT` บน `taskmate`

---

## Phase 2 — แผนการเชื่อมต่อฐานข้อมูล

1. Import `database/schema.sql` (ตรวจก่อนแล้วว่ายังไม่มีฐานข้อมูล `taskmate` → ไม่มีข้อมูลเดิมถูกลบ; ไม่แก้ไฟล์ schema)
2. แยกค่าเชื่อมต่อไว้ใน `php/config/database.local.php` (อยู่ใน `.gitignore`) เผยแพร่เฉพาะ `database.example.php`
3. สร้าง `db()` คืน PDO ตัวเดียว: `ERRMODE_EXCEPTION`, `EMULATE_PREPARES=false`, `utf8mb4`, เขตเวลา +07:00, strict mode
4. หน้ารายการ `php/search.php` → `SELECT ... JOIN categories` แทน PHP Array
5. ฟอร์มงาน/หมวด → ตรวจฝั่ง Server → `INSERT` ด้วย Prepared Statement → Redirect (PRG)
6. ทดสอบด้วยสคริปต์ + ทดสอบในเบราว์เซอร์ (จอมือถือ 375px) แล้วตรวจแถวในฐานข้อมูลจริง

ไม่ทำ: UPDATE, DELETE, Login, ไม่แก้โครงสร้างตาราง, ไม่ลบไฟล์เดิม

---

## Phase 3–4 — ไฟล์ที่สร้าง / แก้ไข

| ไฟล์ | สถานะ | คำอธิบาย |
|---|---|---|
| `php/config/database.example.php` | ใหม่ | แม่แบบค่าเชื่อมต่อ (ไม่มีข้อมูลลับ) + `app_user_id` |
| `php/config/database.local.php` | ใหม่ (ไม่อยู่ใน git / zip) | ค่าจริงของเครื่อง (XAMPP: root, รหัสผ่านว่าง) |
| `php/config/.htaccess` | ใหม่ | `Require all denied` — เปิดไฟล์ config ผ่านเว็บไม่ได้ (ทดสอบแล้วได้ 403) |
| `.gitignore` | ใหม่ | กัน `database.local.php` และไฟล์ zip ไม่ให้ถูก commit |
| `php/includes/db.php` | ใหม่ | `db()` (PDO), `current_user_id()`, `fail_database()` (log รายละเอียด แต่แสดงข้อความทั่วไป), `like_escape()` |
| `php/includes/helpers.php` | แก้ | เพิ่ม `redirect_to()` (HTTP 303 สำหรับ Post/Redirect/Get) |
| `php/handle-task.php` | แก้ | คงการตรวจเดิมทั้งหมด + ตรวจหมวดเป็นตัวเลขและเป็นของผู้ใช้ (R-2), รวม `date+time` เป็น `due_at`, ไม่มีวันที่ → `reminder=none`, ปฏิเสธโหมดแก้ไข (`task_id`) → `INSERT tasks` + `subtasks` ใน Transaction → Redirect ไป `search.php?saved=ID` |
| `php/handle-category.php` | แก้ | ตรวจชื่อซ้ำ (ไม่สนตัวพิมพ์) → `INSERT categories` → อ่านกลับจากฐานข้อมูลมาแสดง |
| `php/categories.php` | ใหม่ | JSON หมวดหมู่ของผู้ใช้ ให้ dropdown ในฟอร์มงานได้ `category_id` จริง |
| `php/search.php` | แก้ | ดึงงานจาก `tasks LEFT JOIN categories` ค้นหลายคำด้วย `LIKE ?` (escape `%` `_`), เรียงค้าง→ความสำคัญ→กำหนดส่ง, แสดง "บันทึกแล้ว", รองรับงานไม่มีกำหนดส่ง |
| `js/pages/task-form.js` | แก้ (+12 บรรทัด) | เมื่อฟอร์มส่งไป PHP ให้โหลดหมวดจาก `php/categories.php` แทน localStorage |
| `tasks.html` | แก้ 1 บรรทัด | ลิงก์ "ดูรายการงานจากฐานข้อมูล" |
| `tests/run-tests.sh` | ใหม่ | ทดสอบอัตโนมัติ 28 กรณี ผ่าน HTTP จริง + ตรวจแถวใน MySQL |
| `Report-2-Nattachai-Database.md` | ใหม่ | รายงานนี้ |

`php/data/tasks.php` (PHP Array เดิม) **เก็บไว้ ไม่ได้ลบ** แต่ไม่ถูกใช้แล้ว • ไม่แก้ `css/style.css` (UI เดิม)

### ความปลอดภัยที่ใช้
- **Prepared Statements ทุกคำสั่ง** (`?` / `:name`) ไม่มีการต่อข้อความผู้ใช้ลง SQL
- **Escape ทุกครั้งที่แสดงผล** ด้วย `e()` = `htmlspecialchars(ENT_QUOTES, UTF-8)` และ `esc()` ฝั่ง JS
- **Whitelist** ค่า ENUM, ตรวจความยาวด้วย `mb_strlen` (ภาษาไทย), กันอักขระควบคุม
- **ไม่รับ `user_id` จากฟอร์ม** และตรวจว่าหมวดเป็นของผู้ใช้เอง
- ข้อผิดพลาดฐานข้อมูลไม่แสดง SQL/รหัสผ่านให้ผู้ใช้เห็น (ทดสอบโดยใส่รหัสผ่านผิด → หน้า 500 ข้อความทั่วไป)

---

## Phase 5 — Test Cases และผลการทดสอบจริง

รันด้วย `bash tests/run-tests.sh` — **ผ่าน 28 / 28** (8 ธ.ค. 2569)

| รหัส | กรณีทดสอบ | ผลที่คาดหวัง | ผล |
|---|---|---|---|
| TC-01 | เรียก `php/categories.php` | ได้หมวดของผู้ใช้ 1 เท่านั้น | ✅ |
| TC-02 | เปิด `php/config/database.local.php` | 403 | ✅ |
| TC-03 | เปิด `php/search.php` | เห็นงานจาก DB ไม่เห็นงานผู้ใช้ 2 | ✅ |
| TC-04 | ค้น "ส่ง รายงาน" | พบ 1 งาน | ✅ |
| TC-05 | ค้น "LAB" | พบ 0 (งานของผู้ใช้ 2) | ✅ |
| TC-06 | ค้น `' OR 1=1 -- ` | พบ 0, จำนวนแถวไม่เปลี่ยน | ✅ |
| TC-07 | ค้น `%` | ไม่เป็น wildcard พบ 0 | ✅ |
| TC-08 | เพิ่มงานครบทุกช่อง | 303 → `search.php?saved=ID` | ✅ |
| TC-09 | ตรวจแถวใน `tasks` | ทุกคอลัมน์ตรงกับที่กรอก ภาษาไทยไม่เพี้ยน | ✅ |
| TC-10 | ตรวจ `subtasks` | 2 แถว เรียงตาม `sort_order` | ✅ |
| TC-11 | หน้ารายการหลังบันทึก | ข้อความ "บันทึก…ลงฐานข้อมูลแล้ว" | ✅ |
| TC-12 | ไม่ใส่วันที่/หมวด | `due_at`, `category_id` = NULL, `reminder` = none | ✅ |
| TC-13 | ชื่อ `<script>alert(1)</script>` | เก็บตามจริง แสดงเป็น `&lt;script&gt;` | ✅ |
| TC-14 | ชื่องานว่าง | 422 ไม่บันทึก | ✅ |
| TC-15 | ชื่อ 101 ตัวอักษร | 422 | ✅ |
| TC-16 | วันที่เมื่อวาน | 422 "ไม่อยู่ในอดีต" | ✅ |
| TC-17 | วันที่ 2026-02-30 | 422 | ✅ |
| TC-18 | priority = urgent | 422 | ✅ |
| TC-19 | หมวด id 4 (ของผู้ใช้ 2) | 422 "ไม่พบหมวดหมู่" | ✅ |
| TC-20 | หมวด = `1 OR 1=1` | 422 | ✅ |
| TC-21 | ทำซ้ำรายวัน แต่ไม่มีวันที่ | 422 | ✅ |
| TC-22 | งานย่อย "Read" + "READ" | 422 ชื่อซ้ำ | ✅ |
| TC-23 | ส่ง `task_id` (แก้ไข) | 422 ยังไม่เปิดใช้ ไม่สร้างแถวใหม่ | ✅ |
| TC-24 | GET `handle-task.php` | 405 | ✅ |
| TC-25 | เพิ่มหมวด สี `#3e9e6a` | บันทึก สีเป็น `#3E9E6A` | ✅ |
| TC-26 | หมวดใหม่ใน dropdown | ปรากฏใน `categories.php` | ✅ |
| TC-27 | ชื่อหมวดซ้ำ (ตัวพิมพ์ต่างกัน) | 422 | ✅ |
| TC-28 | สี `#000000` | 422 | ✅ |

**ทดสอบเพิ่มเติมด้วยมือในเบราว์เซอร์ (จอ 375×812):**
- กรอกฟอร์ม "ทำสไลด์นำเสนอวิชา Web" + หมวดเรียน + งานย่อย 2 ข้อ → บันทึก → ไปหน้ารายการพร้อมข้อความ "รหัสงาน #19" → ตรวจใน MySQL พบแถวและงานย่อยครบ
- ค้น "สไลด์" แบบ live search พบ 2 งาน
- แก้ฟอร์มด้วย DevTools (priority=urgent, หมวดของผู้ใช้อื่น, วันที่ 2020) → Server ตอบ 422 พร้อม 3 ข้อผิดพลาด ไม่บันทึก
- ฐานข้อมูลปิด/รหัสผ่านผิด → หน้า "เชื่อมต่อฐานข้อมูลไม่สำเร็จ" (500) ไม่เปิดเผยรายละเอียด

> ข้อมูลที่เกิดจากการทดสอบขึ้นต้นด้วย `[TEST]` และไม่ถูกลบ (ไม่มี DELETE ในสัปดาห์นี้)

---

## Phase 6 — วิธีทดสอบด้วย XAMPP

1. เปิด XAMPP → Start **Apache** และ **MySQL**
2. วางโฟลเดอร์โปรเจกต์ใน `htdocs` (เช่น `/Applications/XAMPP/xamppfiles/htdocs/Untitled`)
3. สร้างฐานข้อมูล (⚠️ สคริปต์ `DROP DATABASE IF EXISTS taskmate` — ถ้ามีข้อมูลเดิมให้สำรองก่อน)
   - phpMyAdmin → Import → `database/schema.sql` → Go หรือ
   - `/Applications/XAMPP/xamppfiles/bin/mysql -u root < database/schema.sql`
4. คัดลอก `php/config/database.example.php` → `php/config/database.local.php` แล้วแก้ `username` / `password` (XAMPP: `root` / ว่าง)
5. ทดสอบ:
   - หน้ารายการ: `http://localhost/Untitled/php/search.php`
   - ฟอร์มเพิ่มงาน: เข้าสู่ระบบในหน้าแรกด้วยปุ่ม "กรอกบัญชีทดลอง" → `task-form.html` → บันทึก
   - อัตโนมัติ: `bash tests/run-tests.sh` (เปลี่ยน URL ได้ด้วย `BASE=http://localhost/ชื่อโฟลเดอร์`)
6. ตรวจข้อมูลจริง: phpMyAdmin → `taskmate` → ตาราง `tasks` / `subtasks` / `categories`
7. ถ้าเกิดข้อผิดพลาด ดูรายละเอียดที่ `/Applications/XAMPP/xamppfiles/logs/error_log` (ขึ้นต้น `[TaskMate DB]`)

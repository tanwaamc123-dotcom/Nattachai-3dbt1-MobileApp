# DATABASE: ระบบจัดการงานส่วนตัว "TaskMate"

**เวอร์ชัน:** 1.0  •  **วันที่:** 8 ธันวาคม 2569
**ฐานข้อมูล:** MySQL 8.0.16+ / MariaDB 10.4+ (XAMPP)  •  **ชุดอักขระ:** `utf8mb4` / `utf8mb4_unicode_ci`
**ไฟล์ที่เกี่ยวข้อง:** [`schema.sql`](schema.sql) (สร้างฐานข้อมูล + ตาราง + ข้อมูลทดสอบ)
**อ้างอิง:** `docs/Nattachai-Requirements.md` (FR-01–FR-09, NFR-01–NFR-07), `docs/DESIGN-2.md` (ข้อ 1.3 และ 1.4), โค้ดต้นแบบ `js/store.js`, `js/data.js`, `php/handle-*.php`

---

## 0. สมมติฐาน (อ่านก่อน)

| # | ประเด็นที่ข้อมูลยังไม่ครบ | สมมติฐานที่ใช้ |
|---|---|---|
| A-1 | FR-03 บอกว่า "หมวดหมู่**และแท็ก**" แต่ Design (6.4 ข้อ 1) และหน้าจอมีเฉพาะหมวดหมู่ | **ใช้หมวดหมู่อย่างเดียว** (งาน 1 งานมีได้ 0–1 หมวด) ไม่สร้างตาราง `tags` ถ้าภายหลังต้องการแท็ก ให้เพิ่ม `tags` + `task_tags` (ดูข้อ 9) |
| A-2 | การแจ้งเตือนในต้นแบบคำนวณจากงานทุกครั้ง แล้วเก็บสถานะอ่านเป็น `readKeys` | **บันทึกการแจ้งเตือนลงตาราง** `notifications` (PHP สร้างเมื่อถึงเวลา) สถานะอ่านแล้วจึงเป็นคอลัมน์ `is_read` แทน `readKeys` |
| A-3 | ลืมรหัสผ่าน / Google Login อยู่นอก Requirements (Design 6.4) | **ไม่สร้างตาราง** สำหรับ token รีเซ็ตรหัสผ่าน หรือบัญชี OAuth |
| A-4 | Session การเข้าสู่ระบบ | ใช้ PHP Session (`$_SESSION`) ไม่ต้องมีตาราง |
| A-5 | "สำรองข้อมูล" (NFR-05) | หน้าตั้งค่าส่งออก JSON และบันทึกเวลาไว้ใน `users.last_backup_at` ส่วนการสำรองฐานข้อมูลทั้งก้อนใช้ `mysqldump` ของ XAMPP |
| A-6 | เขตเวลา | วันเวลาเก็บเป็น **เวลาท้องถิ่น Asia/Bangkok (+07:00)** ด้วย `DATETIME` ตรงกับ `helpers.php` |
| A-7 | การเลื่อนเวลาแจ้งเตือน (Snooze) | แก้ `tasks.due_at` เป็นเวลาใหม่ (เหมือน `Store.setDue`) ไม่ต้องมีตารางแยก |

---

## 1. วิเคราะห์ข้อมูลที่ระบบต้องจัดเก็บ

| ข้อมูล | มาจาก | ตัวอย่าง |
|---|---|---|
| บัญชีผู้ใช้ | NFR-03, US-06, หน้าจอ 1 | ชื่อ, อีเมล, รหัสผ่าน (hash) |
| การตั้งค่าผู้ใช้ | หน้าจอ 9, NFR-06 | เปิด/ปิดแจ้งเตือน, เวลาเตือนเริ่มต้น, ภาษา, ขนาดตัวอักษร |
| หมวดหมู่ | FR-03, หน้าจอ 8 | ชื่อ "เรียน" สี `#3B6FE0` |
| งาน | FR-01, 02, 04, 05, 09 | ชื่อ, รายละเอียด, กำหนดส่ง, ความสำคัญ, แจ้งเตือน, ทำซ้ำ, สถานะเสร็จ |
| งานย่อย | FR-07 | ชื่อ, สถานะเสร็จ, ลำดับ |
| การแจ้งเตือน | FR-04, หน้าจอ 7 | ประเภท (ใกล้ครบกำหนด/เกินกำหนด/ระบบ), งานที่เกี่ยวข้อง, อ่านแล้วหรือยัง |

**ข้อมูลที่ไม่ต้องเก็บ เพราะคำนวณได้ (Derived data):**
- ความคืบหน้างานย่อย (%) = งานย่อยที่เสร็จ ÷ ทั้งหมด (FR-07)
- "เกินกำหนด" = `is_done = 0 AND due_at < NOW()`
- สถิติ Dashboard (FR-08), จำนวนงานต่อหมวด (หน้าจอ 8), จำนวนแจ้งเตือนที่ยังไม่อ่าน

การไม่เก็บค่าที่คำนวณได้ช่วยให้ข้อมูลไม่ขัดกันเอง เช่น ไม่มีกรณีที่เปอร์เซ็นต์ที่บันทึกไว้ไม่ตรงกับงานย่อยจริง

---

## 2. Entity และ Attribute

| Entity | ความหมาย | Attribute หลัก |
|---|---|---|
| **User** | ผู้ใช้ 1 บัญชี | user_id, name, email, password_hash, notify_enabled, default_reminder, language, font_size, last_backup_at, created_at, updated_at |
| **Category** | หมวดหมู่ของผู้ใช้ | category_id, user_id, name, color, created_at |
| **Task** | งาน 1 รายการ | task_id, user_id, category_id, source_task_id, title, description, due_at, priority, reminder, repeat_rule, is_done, completed_at, created_at, updated_at |
| **Subtask** | ขั้นตอนย่อยของงาน | subtask_id, task_id, title, is_done, sort_order |
| **Notification** | การแจ้งเตือนในแอป | notification_id, task_id, type, message_key, task_due_at, is_read, created_at |

**ความสัมพันธ์ (Cardinality)**
- User 1 — N Category (ผู้ใช้มีหลายหมวด)
- User 1 — N Task
- Category 0..1 — N Task (งานไม่มีหมวดก็ได้)
- Task 1 — N Subtask (สูงสุด 20 ต่องาน ตรวจที่ PHP)
- Task 1 — N Notification
- Task 0..1 — 0..1 Task (งานทำซ้ำ: รอบถัดไปชี้กลับไปรอบที่สร้างมัน)

---

## 3. ER Diagram

```mermaid
erDiagram
    USERS ||--o{ CATEGORIES : "เป็นเจ้าของ"
    USERS ||--o{ TASKS : "เป็นเจ้าของ"
    CATEGORIES |o--o{ TASKS : "จัดกลุ่ม"
    TASKS ||--o{ SUBTASKS : "แตกเป็น"
    TASKS ||--o{ NOTIFICATIONS : "แจ้งเตือนของ"
    TASKS |o--o| TASKS : "รอบถัดไปของ (source_task_id)"

    USERS {
        int_unsigned user_id PK
        varchar60 name
        varchar254 email UK
        varchar255 password_hash
        tinyint1 notify_enabled
        enum default_reminder
        enum language
        enum font_size
        datetime last_backup_at "NULL"
        datetime created_at
        datetime updated_at
    }
    CATEGORIES {
        int_unsigned category_id PK
        int_unsigned user_id FK
        varchar30 name "UK(user_id,name)"
        char7 color
        datetime created_at
    }
    TASKS {
        int_unsigned task_id PK
        int_unsigned user_id FK
        int_unsigned category_id FK "NULL"
        int_unsigned source_task_id FK "NULL"
        varchar100 title
        varchar500 description "NULL"
        datetime due_at "NULL"
        enum priority
        enum reminder
        enum repeat_rule
        tinyint1 is_done
        datetime completed_at "NULL"
        datetime created_at
        datetime updated_at
    }
    SUBTASKS {
        int_unsigned subtask_id PK
        int_unsigned task_id FK
        varchar100 title "UK(task_id,title)"
        tinyint1 is_done
        tinyint_unsigned sort_order
    }
    NOTIFICATIONS {
        int_unsigned notification_id PK
        int_unsigned task_id FK
        enum type
        varchar50 message_key "NULL"
        datetime task_due_at "NULL"
        tinyint1 is_read
        datetime created_at
    }
```

---

## 4. Database Schema (Data Dictionary)

> PK = Primary Key, FK = Foreign Key, UK = Unique Key, NN = NOT NULL

### 4.1 `users`
| คอลัมน์ | ชนิดข้อมูล | Key / Null | ค่าเริ่มต้น | คำอธิบาย |
|---|---|---|---|---|
| user_id | INT UNSIGNED AUTO_INCREMENT | **PK** | | รหัสผู้ใช้ |
| name | VARCHAR(60) | NN | | 2–60 ตัวอักษร (ตาม `handle-register.php`) |
| email | VARCHAR(254) | NN, **UK** | | ความยาวสูงสุดของอีเมลตามมาตรฐาน เก็บเป็นตัวพิมพ์เล็ก |
| password_hash | VARCHAR(255) | NN | | ผลจาก `password_hash()` (bcrypt) ใช้ 255 เผื่อเปลี่ยนเป็น Argon2 |
| notify_enabled | TINYINT(1) | NN | 1 | สวิตช์แจ้งเตือน (0/1) |
| default_reminder | ENUM('none','15m','1h','1d') | NN | '1d' | เวลาเตือนเริ่มต้นของงานใหม่ |
| language | ENUM('th','en') | NN | 'th' | NFR-06 |
| font_size | ENUM('sm','md','lg') | NN | 'md' | NFR-06 |
| last_backup_at | DATETIME | NULL | | NFR-05 |
| created_at / updated_at | DATETIME | NN | CURRENT_TIMESTAMP | `updated_at` อัปเดตอัตโนมัติ |

### 4.2 `categories`
| คอลัมน์ | ชนิดข้อมูล | Key / Null | คำอธิบาย |
|---|---|---|---|
| category_id | INT UNSIGNED AUTO_INCREMENT | **PK** | |
| user_id | INT UNSIGNED | **FK** → users, NN | เจ้าของหมวด |
| name | VARCHAR(30) | NN, **UK(user_id, name)** | ≤30 ตัวอักษร ชื่อซ้ำไม่ได้ภายในผู้ใช้คนเดียว (ไม่สนตัวพิมพ์เล็ก/ใหญ่) |
| color | CHAR(7) | NN, CHECK | ต้องเป็น 1 ใน 6 สี: `#3B6FE0 #E39B2D #3E9E6A #D64545 #8E6BD8 #2BB3C0` |
| created_at | DATETIME | NN | |

### 4.3 `tasks`
| คอลัมน์ | ชนิดข้อมูล | Key / Null | ค่าเริ่มต้น | คำอธิบาย |
|---|---|---|---|---|
| task_id | INT UNSIGNED AUTO_INCREMENT | **PK** | | |
| user_id | INT UNSIGNED | **FK** → users, NN | | เจ้าของงาน |
| category_id | INT UNSIGNED | **FK** → categories, NULL | NULL | NULL = "ไม่มีหมวด" |
| source_task_id | INT UNSIGNED | **FK** → tasks, NULL | NULL | งานทำซ้ำ: รหัสของรอบก่อนหน้าที่สร้างงานนี้ |
| title | VARCHAR(100) | NN, CHECK ไม่ว่าง | | ชื่องาน (ข้อมูลบังคับเพียงช่องเดียว — NFR-02) |
| description | VARCHAR(500) | NULL | | ≤500 ตัวอักษร |
| due_at | DATETIME | NULL | | วันเวลาครบกำหนด รวมวันที่และเวลาไว้ช่องเดียว |
| priority | ENUM('high','medium','low') | NN | 'medium' | FR-02 |
| reminder | ENUM('none','15m','1h','1d') | NN | 'none' | FR-04 แจ้งล่วงหน้า |
| repeat_rule | ENUM('none','daily','weekly','monthly') | NN, CHECK | 'none' | FR-09 ต้องมี `due_at` ถ้าไม่ใช่ 'none' |
| is_done | TINYINT(1) | NN, CHECK | 0 | FR-05 |
| completed_at | DATETIME | NULL, CHECK | | ต้องมีค่า **ก็ต่อเมื่อ** `is_done = 1` |
| created_at / updated_at | DATETIME | NN | CURRENT_TIMESTAMP | |

**Index:** `(user_id, is_done, due_at)` สำหรับ Dashboard/รายการ/เรียงตามวันที่, `(user_id, is_done, completed_at)` สำหรับ "เสร็จสัปดาห์นี้", `(category_id)`, `(source_task_id)`

### 4.4 `subtasks`
| คอลัมน์ | ชนิดข้อมูล | Key / Null | ค่าเริ่มต้น | คำอธิบาย |
|---|---|---|---|---|
| subtask_id | INT UNSIGNED AUTO_INCREMENT | **PK** | | |
| task_id | INT UNSIGNED | **FK** → tasks, NN | | |
| title | VARCHAR(100) | NN, **UK(task_id, title)** | | ห้ามซ้ำในงานเดียวกัน (ไม่สนตัวพิมพ์) |
| is_done | TINYINT(1) | NN | 0 | |
| sort_order | TINYINT UNSIGNED | NN | 0 | ลำดับแสดง (0–255 พอสำหรับสูงสุด 20 รายการ) |

### 4.5 `notifications`
| คอลัมน์ | ชนิดข้อมูล | Key / Null | ค่าเริ่มต้น | คำอธิบาย |
|---|---|---|---|---|
| notification_id | INT UNSIGNED AUTO_INCREMENT | **PK** | | |
| task_id | INT UNSIGNED | **FK** → tasks, NN | | เจ้าของแจ้งเตือน = `tasks.user_id` |
| type | ENUM('due_soon','overdue','system') | NN | | ตรงกับจุดสี ส้ม/แดง/น้ำเงิน ในหน้าจอ 7 |
| message_key | VARCHAR(50) | NULL | | คีย์ข้อความ i18n สำหรับ `system` เช่น `recurringCreated` (รองรับ 2 ภาษา) |
| task_due_at | DATETIME | NULL | | กำหนดส่ง ณ เวลาที่แจ้ง |
| is_read | TINYINT(1) | NN | 0 | ปุ่ม "อ่านทั้งหมด" |
| created_at | DATETIME | NN | CURRENT_TIMESTAMP | แบ่งกลุ่ม วันนี้/เมื่อวาน |

**UK(task_id, type, task_due_at)** — แจ้งเตือนชนิดเดียวกันของงานเดียวกันเกิดได้ครั้งเดียวต่อ 1 กำหนดส่ง ถ้าผู้ใช้กด "เลื่อนเวลา" `due_at` เปลี่ยน จึงแจ้งรอบใหม่ได้ ฝั่ง PHP ใช้ `INSERT IGNORE` สร้างแจ้งเตือนได้โดยไม่ต้องเช็กก่อน

---

## 5. Primary Key, Foreign Key และกฎเมื่อลบ

| Foreign Key | อ้างถึง | ON DELETE | เหตุผล (กฎทางธุรกิจ Design 1.4) |
|---|---|---|---|
| categories.user_id | users.user_id | **CASCADE** | ลบบัญชี → ลบข้อมูลทั้งหมด (NFR-07) |
| tasks.user_id | users.user_id | **CASCADE** | NFR-07 |
| tasks.category_id | categories.category_id | **SET NULL** | กฎข้อ 5: ลบหมวด ไม่ลบงาน งานกลายเป็น "ไม่มีหมวด" |
| tasks.source_task_id | tasks.task_id | **SET NULL** | ลบรอบเก่าได้ รอบใหม่ยังอยู่ |
| subtasks.task_id | tasks.task_id | **CASCADE** | งานย่อยไม่มีความหมายถ้าไม่มีงานแม่ |
| notifications.task_id | tasks.task_id | **CASCADE** | ลบงาน → แจ้งเตือนของงานนั้นหายด้วย (ลบบัญชีก็ลบต่อเนื่องผ่าน tasks) |

ทุก FK ใช้ `ON UPDATE CASCADE` และทุกตารางใช้ PK แบบ `INT UNSIGNED AUTO_INCREMENT` (Surrogate Key) เพราะสั้น เร็วในการ join และไม่เปลี่ยนเมื่อผู้ใช้แก้ชื่อหรืออีเมล

**ตรวจแล้ว (ทดสอบบน MariaDB 10.4.28):** ลบหมวด "เรียน" → งาน 3 งานกลายเป็น `category_id = NULL`; ลบผู้ใช้ 1 → หมวด งาน งานย่อย และแจ้งเตือนของผู้ใช้ 1 หายทั้งหมด ข้อมูลผู้ใช้ 2 ยังอยู่ครบ

---

## 6. เหตุผลของการออกแบบ

1. **5 ตาราง ตามข้อ 1.3 ของ Design พอดี** ไม่มีตารางเกิน Requirements (ไม่มี tags, settings แยก, password_resets, sessions, logs)
2. **Normalization ระดับ 3NF**
   - งานย่อยแยกตาราง (ไม่เก็บเป็น JSON แบบต้นแบบ) เพื่อติ๊กทีละข้อ นับความคืบหน้า และบังคับ "ห้ามชื่อซ้ำ" ได้ด้วยฐานข้อมูล
   - `notifications` **ไม่มี** `user_id` ของตัวเอง หาเจ้าของผ่าน `tasks.user_id` จึงไม่มีทางที่แจ้งเตือนจะชี้ไปผู้ใช้คนหนึ่ง แต่งานเป็นของอีกคน
   - ไม่เก็บชื่องานซ้ำในแจ้งเตือน (ต้นแบบเก็บ `taskTitle`) ใช้ JOIN แทน ชื่องานจึงตรงเสมอหลังแก้ไข
3. **การตั้งค่าผู้ใช้อยู่ในตาราง `users`** เพราะเป็นความสัมพันธ์ 1:1 และมีเพียง 4 ค่า ไม่คุ้มที่จะแยกตาราง
4. **ENUM สำหรับตัวเลือกคงที่** (priority, reminder, repeat_rule, type, language, font_size) ใช้ค่าเดียวกับ whitelist ใน `handle-task.php` และ `store.js` ฐานข้อมูลจึงปฏิเสธค่าแปลก ๆ ได้แม้ PHP ตรวจพลาด อ่านง่ายใน phpMyAdmin และใช้พื้นที่เพียง 1 ไบต์
5. **CHECK constraint** บังคับกฎที่ ENUM ทำไม่ได้: สีต้องอยู่ใน 6 สี, `is_done` กับ `completed_at` ต้องสอดคล้องกัน, งานทำซ้ำต้องมีกำหนดส่ง, ชื่องานห้ามว่าง (MariaDB 10.2+ และ MySQL 8.0.16+ บังคับใช้ CHECK จริง)
6. **`DATETIME` แทน `TIMESTAMP`** ไม่ถูกแปลงเขตเวลาอัตโนมัติ ตรงกับเวลาท้องถิ่นที่ผู้ใช้เลือก และไม่มีปัญหาปี 2038 กับกำหนดส่งระยะไกล
7. **`due_at` ช่องเดียว** แทนการแยกวันที่/เวลา ทำให้เทียบ "เกินกำหนด" และเรียงลำดับได้ด้วยคำสั่งเดียว (PHP รวม `date` + `time` จากฟอร์มก่อนบันทึก ถ้าไม่ระบุเวลาใช้ 23:59 เหมือน `handle-task.php`)
8. **งานทำซ้ำใช้ `source_task_id` (self-reference)** เมื่อติ๊กเสร็จ PHP สร้างงานแถวใหม่ที่ `source_task_id` = งานเดิม ถ้าผู้ใช้กู้คืน (FR-05) ก็หางานรอบถัดไปที่ยังไม่เสร็จจากคอลัมน์นี้แล้วลบทิ้งได้ (ตรงกับ `spawnedNextId` ใน `store.js`)
9. **`utf8mb4_unicode_ci`** เก็บภาษาไทยและอีโมจิได้ และเปรียบเทียบแบบไม่สนตัวพิมพ์ ทำให้ UNIQUE ของอีเมล ชื่อหมวด และชื่องานย่อย ทำงานตามกฎ "ห้ามซ้ำ (ไม่สนตัวพิมพ์)" ได้ทันที
10. **Index เท่าที่ใช้จริง** — คำค้น (FR-06) ใช้ `LIKE '%คำ%'` เพราะต้องค้นบางส่วนของคำ และ FULLTEXT ตัดคำภาษาไทยไม่ได้ ข้อมูลส่วนตัวต่อคนมีไม่กี่ร้อยแถว จึงเร็วพอ (NFR-04)

---

## 7. กฎที่ PHP ต้องตรวจเอง (ฐานข้อมูลบังคับไม่ได้)

| # | กฎ | วิธีทำใน PHP |
|---|---|---|
| R-1 | **ทุกคำสั่งต้องกรองด้วยผู้ใช้ที่ล็อกอิน** (NFR-03) | `WHERE user_id = ?` จาก `$_SESSION` เสมอ ห้ามรับ `user_id` จากฟอร์ม |
| R-2 | `tasks.category_id` ต้องเป็นหมวดของผู้ใช้คนเดียวกัน | ก่อนบันทึก: `SELECT 1 FROM categories WHERE category_id=? AND user_id=?` (ทดสอบแล้ว: ฐานข้อมูลยอมรับหมวดของคนอื่นถ้าไม่ตรวจ) |
| R-3 | งานย่อย ≤ 20 รายการต่องาน | ตรวจจำนวนก่อน INSERT (มีใน `handle-task.php` แล้ว) |
| R-4 | ห้ามกำหนดส่งในอดีตตอน "เพิ่ม" งาน | มีใน `handle-task.php` แล้ว (ตอนแก้ไขอนุญาต) |
| R-5 | ทำเสร็จงานทำซ้ำ → สร้างรอบถัดไป + แจ้งเตือน `system` | ทำใน **Transaction** เดียว: UPDATE งานเดิม, INSERT งานใหม่ + คัดลอกงานย่อย (`is_done=0`), INSERT แจ้งเตือน |
| R-6 | ตั้ง `completed_at` พร้อม `is_done` | `SET is_done=1, completed_at=NOW()` / กู้คืน `SET is_done=0, completed_at=NULL` (CHECK จะปฏิเสธถ้าลืม) |
| R-7 | ใช้ Prepared Statement (PDO) ทุกคำสั่ง และเปิด strict `sql_mode` | XAMPP เปิด `STRICT_TRANS_TABLES` เป็นค่าเริ่มต้น ข้อมูลยาวเกิน/ENUM ผิดจะ error แทนการตัดทิ้งเงียบ ๆ |
| R-8 | รหัสผ่าน | `password_hash()` / `password_verify()` ห้ามเก็บข้อความจริง |

---

## 8. ข้อมูลจำลองสำหรับทดสอบ

อยู่ท้าย `schema.sql` วันที่คำนวณจาก `CURDATE()` จึงมี "งานวันนี้" และ "เกินกำหนด" ทุกครั้งที่ import (เหมือน `js/data.js`)

| บัญชีทดสอบ | รหัสผ่าน | ใช้ทดสอบ |
|---|---|---|
| `demo@taskmate.test` | `Demo1234` | ข้อมูลหลัก ตรงกับ `Seed.DEMO` |
| `test@taskmate.test` | `Test1234` | ผู้ใช้คนที่ 2 ตรวจว่าแต่ละคนเห็นเฉพาะข้อมูลตนเอง และชื่อหมวดซ้ำข้ามผู้ใช้ได้ |

> บัญชีเหล่านี้เป็น test fixture เท่านั้น รหัสผ่านเก็บเป็น bcrypt hash ห้ามใช้บนระบบจริง

| ตาราง | จำนวน | ครอบคลุมกรณี |
|---|---|---|
| users | 2 | ภาษา/ขนาดตัวอักษร/ปิดแจ้งเตือน ต่างกัน |
| categories | 5 | หมวดเริ่มต้น 3 หมวด + ชื่อ "เรียน" ซ้ำข้ามผู้ใช้ |
| tasks | 15 | วันนี้ 5, เกินกำหนด 1, ล่วงหน้า 3, เสร็จแล้ว 5, ไม่มีหมวด, ไม่มีกำหนดส่ง, ทำซ้ำรายวัน/สัปดาห์/เดือน, สายงานทำซ้ำ (task 2 → 3) |
| subtasks | 9 | ความคืบหน้า 50% (2/4) และ 33% (1/3) |
| notifications | 4 | system (อ่านแล้ว), overdue, due_soon × 2 (ยังไม่อ่าน) |

---

## 9. ตรวจสอบความสอดคล้องกับ Requirements

### 9.1 Functional Requirements
| FR | ความสามารถ | ตาราง / คอลัมน์ | ผลทดสอบด้วยข้อมูลจำลอง |
|---|---|---|---|
| FR-01 | เพิ่ม/แก้ไข/ลบงาน | `tasks` (title, description, due_at) | ✅ INSERT/UPDATE/DELETE + งานย่อยและแจ้งเตือนถูกลบตาม |
| FR-02 | ลำดับความสำคัญ | `tasks.priority` ENUM | ✅ `ORDER BY FIELD(priority,'high','medium','low')` |
| FR-03 | หมวดหมู่ ~~และแท็ก~~ | `categories`, `tasks.category_id` | ✅ หมวดหมู่ / ⚠️ แท็กไม่ได้ทำ (สมมติฐาน A-1) |
| FR-04 | กำหนดส่งและแจ้งเตือน | `tasks.due_at`, `tasks.reminder`, `notifications`, `users.notify_enabled` | ✅ แจ้งเตือนยังไม่อ่าน 3 รายการของผู้ใช้ 1 |
| FR-05 | ทำเครื่องหมายเสร็จ/กู้คืน | `tasks.is_done`, `completed_at` | ✅ CHECK ปฏิเสธ is_done=1 ที่ไม่มี completed_at |
| FR-06 | ค้นหาและกรอง | title (LIKE), is_done, due_at, priority, category_id | ✅ ค้น "งาน" ได้เฉพาะงานของผู้ใช้ 1 / ค้น "LAB" เจอ "Finish lab report" (ไม่สนตัวพิมพ์) |
| FR-07 | งานย่อย + % | `subtasks` | ✅ 50% และ 33% |
| FR-08 | Dashboard | คำนวณจาก `tasks` | ✅ วันนี้ค้าง 4, เกินกำหนด 1, เสร็จสัปดาห์นี้ 3 |
| FR-09 | งานทำซ้ำ | `tasks.repeat_rule`, `source_task_id` | ✅ task 3 มี source = task 2; CHECK บังคับต้องมี due_at |

### 9.2 Non-Functional Requirements ที่เกี่ยวกับฐานข้อมูล
| NFR | การรองรับ |
|---|---|
| NFR-03 ความปลอดภัย | `password_hash` (bcrypt), ทุกข้อมูลผูกกับ `user_id` + กฎ R-1, R-2 |
| NFR-04 ประสิทธิภาพ | Index ตามคำสั่งที่ใช้บ่อย, ไม่มีตารางเกินจำเป็น |
| NFR-05 ความเชื่อถือได้ | InnoDB (Transaction + crash recovery), FK กันข้อมูลกำพร้า, `last_backup_at`, สำรองด้วย `mysqldump` |
| NFR-06 การเข้าถึง | `users.language`, `users.font_size`, `utf8mb4` สำหรับภาษาไทย, `message_key` แทนข้อความตายตัว |
| NFR-07 ความเป็นส่วนตัว | `DELETE FROM users WHERE user_id=?` คำสั่งเดียว ลบทุกอย่างของผู้ใช้ผ่าน CASCADE |

### 9.3 การทดสอบข้อจำกัด (ทุกข้อถูกปฏิเสธตามที่ออกแบบ)
อีเมลซ้ำ (ตัวพิมพ์ต่างกัน) • ชื่อหมวดซ้ำในผู้ใช้เดียวกัน • สีนอก 6 สี • priority ไม่ถูกต้อง • is_done=1 ไม่มี completed_at • ทำซ้ำไม่มีกำหนดส่ง • ชื่องานว่าง • ชื่องาน >100 ตัวอักษร • งานของผู้ใช้ที่ไม่มีอยู่ • งานย่อยชื่อซ้ำ (ตัวพิมพ์ต่างกัน) • แจ้งเตือนซ้ำ

### 9.4 สิ่งที่ยังไม่ครอบคลุม / ต้องตัดสินใจ
1. **แท็ก (FR-03)** — ถ้าต้องการ เพิ่ม `tags(tag_id, user_id, name)` + `task_tags(task_id, tag_id)` แบบ Many-to-Many
2. **ส่งแจ้งเตือนทางอีเมล/Web Push** (Requirements ข้อ 8) — ตารางนี้รองรับการแจ้งเตือนในแอปเท่านั้น ถ้าจะส่งออกนอกแอปอาจเพิ่มคอลัมน์ `sent_at` ภายหลัง
3. **ข้อมูลออฟไลน์/ซิงก์ (NFR-05, G-2)** — ยังไม่ได้ออกแบบ (เป็นเรื่องฝั่ง Client)

---

## 10. คำสั่ง SQL ตัวอย่างที่หน้าจอต้องใช้

```sql
-- Dashboard (FR-08)  — :uid มาจาก $_SESSION
SELECT SUM(is_done=0 AND DATE(due_at)=CURDATE())  AS today_open,
       SUM(is_done=0 AND due_at < NOW())          AS overdue,
       SUM(is_done=1 AND completed_at >= CURDATE() - INTERVAL WEEKDAY(CURDATE()) DAY) AS done_this_week
FROM tasks WHERE user_id = :uid;

-- รายการงาน + หมวด + ความคืบหน้างานย่อย (FR-02, 06, 07)
SELECT t.*, c.name AS category_name, c.color,
       COUNT(s.subtask_id) AS sub_total, COALESCE(SUM(s.is_done),0) AS sub_done
FROM tasks t
LEFT JOIN categories c ON c.category_id = t.category_id
LEFT JOIN subtasks   s ON s.task_id     = t.task_id
WHERE t.user_id = :uid AND t.is_done = 0 AND t.title LIKE CONCAT('%', :q, '%')
GROUP BY t.task_id
ORDER BY FIELD(t.priority,'high','medium','low'), t.due_at IS NULL, t.due_at;

-- จำนวนงานต่อหมวด (หน้าจอ 8)
SELECT c.*, COUNT(t.task_id) AS task_count
FROM categories c LEFT JOIN tasks t ON t.category_id = c.category_id
WHERE c.user_id = :uid GROUP BY c.category_id;

-- แจ้งเตือนที่ยังไม่อ่าน (หน้าจอ 7 / badge)
SELECT n.*, t.title FROM notifications n JOIN tasks t USING (task_id)
WHERE t.user_id = :uid AND n.is_read = 0 ORDER BY n.created_at DESC;

-- อ่านทั้งหมด
UPDATE notifications n JOIN tasks t USING (task_id)
SET n.is_read = 1 WHERE t.user_id = :uid;
```

---

## 11. วิธีติดตั้งบน XAMPP

1. เปิด **MySQL** ใน XAMPP Control Panel
2. เปิด `http://localhost/phpmyadmin` → แท็บ **Import** → เลือก `database/schema.sql` → **Go**
   หรือใช้ Terminal:
   ```bash
   /Applications/XAMPP/xamppfiles/bin/mysql -u root < database/schema.sql
   ```
3. ตรวจผล: ฐานข้อมูล `taskmate` มี 5 ตาราง ข้อมูล users 2 / categories 5 / tasks 15 / subtasks 9 / notifications 4

> ⚠️ สคริปต์ `DROP DATABASE IF EXISTS taskmate` ก่อนสร้างใหม่ — ข้อมูลเดิมในฐานข้อมูลชื่อนี้จะหายทุกครั้งที่ import

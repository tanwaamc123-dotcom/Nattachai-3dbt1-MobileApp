-- =========================================================
-- TaskMate — Database Schema + Seed Data
-- ---------------------------------------------------------
-- ฐานข้อมูล : MySQL 8.0.16+ / MariaDB 10.4+ (ทดสอบกับ XAMPP MariaDB 10.4.28)
-- ชุดอักขระ : utf8mb4 / utf8mb4_unicode_ci (รองรับภาษาไทยและอีโมจิ)
-- Engine    : InnoDB (รองรับ Foreign Key และ Transaction)
-- เอกสาร    : database/DATABASE.md
--
-- วิธีใช้ (XAMPP):
--   phpMyAdmin → แท็บ Import → เลือกไฟล์นี้ → Go
--   หรือ: /Applications/XAMPP/xamppfiles/bin/mysql -u root < database/schema.sql
--
-- คำเตือน: สคริปต์นี้ DROP ฐานข้อมูล taskmate เดิมทิ้งก่อนสร้างใหม่
-- =========================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';   -- ให้ CURDATE()/NOW() ตรงกับ Asia/Bangkok ที่ PHP ใช้

DROP DATABASE IF EXISTS taskmate;
CREATE DATABASE taskmate
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE taskmate;

-- ---------------------------------------------------------
-- 1) users — บัญชีผู้ใช้ + การตั้งค่าส่วนตัว (NFR-03, NFR-06, NFR-07)
-- ---------------------------------------------------------
CREATE TABLE users (
  user_id           INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  name              VARCHAR(60)      NOT NULL,                 -- 2–60 ตัวอักษร (handle-register.php)
  email             VARCHAR(254)     NOT NULL,                 -- เก็บเป็นตัวพิมพ์เล็กเสมอ
  password_hash     VARCHAR(255)     NOT NULL,                 -- password_hash() / bcrypt (NFR-03)
  notify_enabled    TINYINT(1)       NOT NULL DEFAULT 1,       -- สวิตช์เปิดแจ้งเตือน
  default_reminder  ENUM('none','15m','1h','1d') NOT NULL DEFAULT '1d',
  language          ENUM('th','en')  NOT NULL DEFAULT 'th',
  font_size         ENUM('sm','md','lg') NOT NULL DEFAULT 'md',
  last_backup_at    DATETIME         NULL,                     -- สำรองข้อมูลล่าสุด (NFR-05)
  created_at        DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT chk_users_notify CHECK (notify_enabled IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 2) categories — หมวดหมู่ของผู้ใช้แต่ละคน (FR-03)
-- ---------------------------------------------------------
CREATE TABLE categories (
  category_id  INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED  NOT NULL,
  name         VARCHAR(30)   NOT NULL,                         -- ≤30 ตัวอักษร (handle-category.php)
  color        CHAR(7)       NOT NULL,                         -- หนึ่งใน 6 สีของแอป
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (category_id),
  UNIQUE KEY uq_categories_user_name (user_id, name),          -- ชื่อซ้ำไม่ได้ในผู้ใช้คนเดียวกัน (ไม่สนตัวพิมพ์)
  CONSTRAINT fk_categories_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,                       -- ลบบัญชี → ลบหมวดหมู่ (NFR-07)
  CONSTRAINT chk_categories_color CHECK (color IN
    ('#3B6FE0','#E39B2D','#3E9E6A','#D64545','#8E6BD8','#2BB3C0'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 3) tasks — งาน (FR-01, 02, 04, 05, 09)
-- ---------------------------------------------------------
CREATE TABLE tasks (
  task_id         INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED  NOT NULL,
  category_id     INT UNSIGNED  NULL,                          -- NULL = "ไม่มีหมวด"
  source_task_id  INT UNSIGNED  NULL,                          -- งานทำซ้ำ: รอบก่อนหน้าที่สร้างงานนี้ (FR-09)
  title           VARCHAR(100)  NOT NULL,
  description     VARCHAR(500)  NULL,
  due_at          DATETIME      NULL,                          -- NULL = ไม่มีกำหนดส่ง
  priority        ENUM('high','medium','low') NOT NULL DEFAULT 'medium',
  reminder        ENUM('none','15m','1h','1d') NOT NULL DEFAULT 'none',
  repeat_rule     ENUM('none','daily','weekly','monthly') NOT NULL DEFAULT 'none',
  is_done         TINYINT(1)    NOT NULL DEFAULT 0,
  completed_at    DATETIME      NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id),
  KEY idx_tasks_user_done_due (user_id, is_done, due_at),     -- Dashboard / แท็บ / เรียงตามวันที่
  KEY idx_tasks_user_done_completed (user_id, is_done, completed_at), -- สถิติเสร็จในสัปดาห์ (FR-08)
  KEY idx_tasks_category (category_id),
  KEY idx_tasks_source (source_task_id),
  CONSTRAINT fk_tasks_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_tasks_category
    FOREIGN KEY (category_id) REFERENCES categories (category_id)
    ON DELETE SET NULL ON UPDATE CASCADE,                      -- ลบหมวด ไม่ลบงาน (กฎข้อ 5)
  CONSTRAINT fk_tasks_source
    FOREIGN KEY (source_task_id) REFERENCES tasks (task_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_tasks_done CHECK (
    (is_done = 0 AND completed_at IS NULL) OR
    (is_done = 1 AND completed_at IS NOT NULL)),
  CONSTRAINT chk_tasks_repeat_needs_due CHECK (repeat_rule = 'none' OR due_at IS NOT NULL),
  CONSTRAINT chk_tasks_title CHECK (CHAR_LENGTH(TRIM(title)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 4) subtasks — งานย่อย (FR-07)
-- ---------------------------------------------------------
CREATE TABLE subtasks (
  subtask_id  INT UNSIGNED       NOT NULL AUTO_INCREMENT,
  task_id     INT UNSIGNED       NOT NULL,
  title       VARCHAR(100)       NOT NULL,
  is_done     TINYINT(1)         NOT NULL DEFAULT 0,
  sort_order  TINYINT UNSIGNED   NOT NULL DEFAULT 0,           -- ลำดับการแสดง (ไม่เกิน 20 รายการ/งาน)
  PRIMARY KEY (subtask_id),
  UNIQUE KEY uq_subtasks_task_title (task_id, title),          -- งานย่อยชื่อซ้ำในงานเดียวกันไม่ได้
  KEY idx_subtasks_task_order (task_id, sort_order),
  CONSTRAINT fk_subtasks_task
    FOREIGN KEY (task_id) REFERENCES tasks (task_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_subtasks_done CHECK (is_done IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 5) notifications — การแจ้งเตือนในแอป (FR-04)
-- ---------------------------------------------------------
CREATE TABLE notifications (
  notification_id  INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  task_id          INT UNSIGNED  NOT NULL,
  type             ENUM('due_soon','overdue','system') NOT NULL,
  message_key      VARCHAR(50)   NULL,                         -- คีย์ข้อความ i18n ของ type=system เช่น recurringCreated
  task_due_at      DATETIME      NULL,                         -- กำหนดส่ง ณ ตอนแจ้ง (กันแจ้งซ้ำ / เลื่อนเวลาแล้วแจ้งใหม่)
  is_read          TINYINT(1)    NOT NULL DEFAULT 0,
  created_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  UNIQUE KEY uq_notifications_once (task_id, type, task_due_at),
  KEY idx_notifications_read (is_read, created_at),
  CONSTRAINT fk_notifications_task
    FOREIGN KEY (task_id) REFERENCES tasks (task_id)
    ON DELETE CASCADE ON UPDATE CASCADE,                       -- ลบงาน/ลบบัญชี → ลบแจ้งเตือน (เจ้าของ = tasks.user_id)
  CONSTRAINT chk_notifications_read CHECK (is_read IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- =========================================================
-- ข้อมูลจำลองสำหรับทดสอบ (Seed Data)
-- ---------------------------------------------------------
-- วันที่คำนวณจาก CURDATE() เพื่อให้มี "งานวันนี้ / เกินกำหนด"
-- ทุกครั้งที่ import (เหมือน js/data.js)
--
-- บัญชีทดสอบ (test fixture เท่านั้น ห้ามใช้ในระบบจริง):
--   demo@taskmate.test  / Demo1234   ← ตรงกับ Seed.DEMO ใน js/data.js
--   test@taskmate.test  / Test1234   ← ผู้ใช้คนที่ 2 ใช้ทดสอบการแยกข้อมูล (NFR-03)
-- =========================================================

INSERT INTO users (user_id, name, email, password_hash, notify_enabled, default_reminder, language, font_size, created_at) VALUES
  (1, 'สมใจ ใจดี',  'demo@taskmate.test', '$2y$10$sC4UtDzr5DDqpY0RjLsG7OWBsls3XVDgCIB/KtrTNoaTNDMSjnnzS', 1, '1d', 'th', 'md', CURDATE() - INTERVAL 14 DAY),
  (2, 'Test User', 'test@taskmate.test', '$2y$10$TSMNutcfZRNpjo7Xvt4iq.zsX.HF/M/qY3FQetmtwkVZ3VVYt7H/e', 0, '1h', 'en', 'lg', CURDATE() - INTERVAL 3 DAY);

INSERT INTO categories (category_id, user_id, name, color) VALUES
  (1, 1, 'เรียน',   '#3B6FE0'),
  (2, 1, 'ทำงาน',   '#E39B2D'),
  (3, 1, 'ส่วนตัว', '#3E9E6A'),
  (4, 2, 'เรียน',   '#3B6FE0'),   -- ชื่อซ้ำกับของผู้ใช้ 1 ได้ เพราะ UNIQUE เป็นราย user
  (5, 2, 'Errands', '#8E6BD8');

-- คอลัมน์: (task_id, user_id, category_id, source_task_id, title, description, due_at, priority, reminder, repeat_rule, is_done, completed_at)
INSERT INTO tasks (task_id, user_id, category_id, source_task_id, title, description, due_at, priority, reminder, repeat_rule, is_done, completed_at) VALUES
  -- ผู้ใช้ 1 : งานวันนี้
  ( 1, 1, 1,    NULL, 'ส่งรายงานโครงการ', 'รวบรวมผลสำรวจและเขียนสรุปส่งอาจารย์',
       TIMESTAMP(CURDATE(), '17:00'),                 'high',   '1d',   'none',    0, NULL),
  -- งานทำซ้ำรายสัปดาห์: รอบที่แล้ว (เสร็จแล้ว) → รอบปัจจุบัน
  ( 2, 1, 2,    NULL, 'ประชุมทีมรายสัปดาห์', NULL,
       TIMESTAMP(CURDATE() - INTERVAL 7 DAY, '14:00'), 'medium', '1h',   'weekly',  1, TIMESTAMP(CURDATE() - INTERVAL 7 DAY, '15:00')),
  ( 3, 1, 2,       2, 'ประชุมทีมรายสัปดาห์', NULL,
       TIMESTAMP(CURDATE(), '14:00'),                 'medium', '1h',   'weekly',  0, NULL),
  ( 4, 1, 1,    NULL, 'ทบทวนบทเรียนคณิตศาสตร์', NULL,
       TIMESTAMP(CURDATE(), '21:00'),                 'medium', 'none', 'none',    0, NULL),
  ( 5, 1, NULL, NULL, 'โทรหาคุณแม่', NULL,                                          -- ไม่มีหมวด
       TIMESTAMP(CURDATE(), '20:00'),                 'low',    '15m',  'none',    0, NULL),
  ( 6, 1, 3,    NULL, 'ซื้อของเข้าบ้าน', NULL,
       TIMESTAMP(CURDATE(), '19:00'),                 'low',    'none', 'none',    1, TIMESTAMP(CURDATE(), '08:30')),
  -- ผู้ใช้ 1 : เกินกำหนด
  ( 7, 1, 3,    NULL, 'จ่ายค่าไฟ', NULL,
       TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '12:00'), 'high',   '1d',   'monthly', 0, NULL),
  -- ผู้ใช้ 1 : งานล่วงหน้า
  ( 8, 1, 2,    NULL, 'เตรียมสไลด์นำเสนอ', NULL,
       TIMESTAMP(CURDATE() + INTERVAL 1 DAY, '09:00'), 'high',   '1d',   'none',    0, NULL),
  ( 9, 1, 1,    NULL, 'อ่านหนังสือสอบ', NULL,
       TIMESTAMP(CURDATE() + INTERVAL 3 DAY, '20:00'), 'medium', '1d',   'none',    0, NULL),
  (10, 1, 3,    NULL, 'ออกกำลังกาย 30 นาที', NULL,
       TIMESTAMP(CURDATE() + INTERVAL 1 DAY, '06:30'), 'low',    'none', 'daily',   0, NULL),
  -- ผู้ใช้ 1 : เสร็จแล้ว (ใช้คำนวณ "เสร็จสัปดาห์นี้")
  (11, 1, 1,    NULL, 'ส่งการบ้านภาษาอังกฤษ', NULL,
       TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '23:00'), 'medium', 'none', 'none',    1, TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '20:00')),
  (12, 1, 3,    NULL, 'จองตั๋วรถกลับบ้าน', NULL,
       NULL,                                          'medium', 'none', 'none',    1, TIMESTAMP(CURDATE(), '07:00')),
  (13, 1, 2,    NULL, 'ส่งใบแจ้งหนี้ลูกค้า', NULL,
       TIMESTAMP(CURDATE() - INTERVAL 2 DAY, '17:00'), 'high',   'none', 'none',    1, TIMESTAMP(CURDATE() - INTERVAL 2 DAY, '15:00')),
  -- ผู้ใช้ 2 : ใช้ตรวจว่าผู้ใช้ 1 มองไม่เห็นข้อมูลนี้
  (14, 2, 4,    NULL, 'Finish lab report', 'Chemistry lab #3',
       TIMESTAMP(CURDATE() + INTERVAL 2 DAY, '10:00'), 'high',   '1h',   'none',    0, NULL),
  (15, 2, 5,    NULL, 'Buy groceries', NULL,
       NULL,                                          'low',    'none', 'none',    0, NULL);

INSERT INTO subtasks (task_id, title, is_done, sort_order) VALUES
  (1, 'ค้นคว้าข้อมูล',      1, 1),
  (1, 'ออกแบบแบบสอบถาม',  1, 2),
  (1, 'เขียนบทสรุป',        0, 3),
  (1, 'จัดรูปเล่ม',          0, 4),
  (9, 'บทที่ 1–3',          1, 1),
  (9, 'บทที่ 4–6',          0, 2),
  (9, 'ทำข้อสอบเก่า',       0, 3),
  (14, 'Write results',    0, 1),
  (14, 'Draw graphs',      0, 2);

INSERT INTO notifications (task_id, type, message_key, task_due_at, is_read, created_at) VALUES
  (3, 'system',   'recurringCreated', NULL,                                    1, TIMESTAMP(CURDATE() - INTERVAL 7 DAY, '15:00')),
  (7, 'overdue',  NULL,               TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '12:00'), 0, TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '12:00')),
  (1, 'due_soon', NULL,               TIMESTAMP(CURDATE(), '17:00'),           0, TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '17:00')),
  (3, 'due_soon', NULL,               TIMESTAMP(CURDATE(), '14:00'),           0, TIMESTAMP(CURDATE(), '13:00'));

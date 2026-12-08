<?php
/* =========================================================
 * database.example.php — ตัวอย่างการตั้งค่าฐานข้อมูล (เผยแพร่ได้ ไม่มีข้อมูลลับ)
 *
 * วิธีใช้:
 *   1) คัดลอกไฟล์นี้เป็น  php/config/database.local.php
 *   2) แก้ค่าในไฟล์ .local ให้ตรงกับเครื่องของคุณ
 *   ไฟล์ database.local.php อยู่ใน .gitignore — ห้าม commit / ห้ามใส่ใน zip ที่แจก
 *
 * XAMPP ค่าเริ่มต้น: host 127.0.0.1, port 3306, user root, password ว่าง
 * ========================================================= */
declare(strict_types=1);

return [
    'host'     => '127.0.0.1',
    'port'     => 3306,
    'dbname'   => 'taskmate',
    'username' => 'your_db_user',
    'password' => 'your_db_password',

    // ยังไม่มีระบบ Login (นอกขอบเขตสัปดาห์นี้) จึงผูกข้อมูลทั้งหมดกับผู้ใช้ทดสอบคนนี้ชั่วคราว
    // 1 = demo@taskmate.test จาก database/schema.sql — เมื่อทำ Login ให้เปลี่ยนไปใช้ $_SESSION แทน
    'app_user_id' => 1,
];

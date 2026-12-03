<?php
/* =========================================================
 * tasks.php — ข้อมูลตัวอย่างในรูป PHP Array (แทนฐานข้อมูล)
 * ไฟล์นี้ "return" อาเรย์ ใช้ด้วย: $tasks = require 'data/tasks.php';
 * เพิ่ม/แก้รายการได้ที่นี่ แล้วลองค้นหาได้ทันที
 * priority: high | medium | low   |   done: true = เสร็จแล้ว
 * ========================================================= */
declare(strict_types=1);

return [
    ['id' => 1,  'title' => 'ส่งรายงานโครงการ',          'category' => 'เรียน',    'priority' => 'high',   'due' => '2026-12-03 17:00', 'done' => false],
    ['id' => 2,  'title' => 'เตรียมสไลด์นำเสนอ',         'category' => 'ทำงาน',    'priority' => 'high',   'due' => '2026-12-04 09:00', 'done' => false],
    ['id' => 3,  'title' => 'ประชุมทีมรายสัปดาห์',        'category' => 'ทำงาน',    'priority' => 'medium', 'due' => '2026-12-03 14:00', 'done' => false],
    ['id' => 4,  'title' => 'อ่านหนังสือสอบ',            'category' => 'เรียน',    'priority' => 'medium', 'due' => '2026-12-06 20:00', 'done' => false],
    ['id' => 5,  'title' => 'ซื้อของเข้าบ้าน',            'category' => 'ส่วนตัว',  'priority' => 'low',    'due' => '2026-12-03 19:00', 'done' => true],
    ['id' => 6,  'title' => 'จ่ายค่าไฟ',                'category' => 'ส่วนตัว',  'priority' => 'high',   'due' => '2026-12-02 12:00', 'done' => false],
    ['id' => 7,  'title' => 'จ่ายค่าน้ำ',                'category' => 'ส่วนตัว',  'priority' => 'medium', 'due' => '2026-12-10 12:00', 'done' => false],
    ['id' => 8,  'title' => 'ส่งการบ้านภาษาอังกฤษ',      'category' => 'เรียน',    'priority' => 'medium', 'due' => '2026-12-02 23:00', 'done' => true],
    ['id' => 9,  'title' => 'ส่งใบแจ้งหนี้ลูกค้า',        'category' => 'ทำงาน',    'priority' => 'high',   'due' => '2026-12-01 17:00', 'done' => true],
    ['id' => 10, 'title' => 'ออกกำลังกาย 30 นาที',       'category' => 'ส่วนตัว',  'priority' => 'low',    'due' => '2026-12-04 06:30', 'done' => false],
    ['id' => 11, 'title' => 'โทรหาคุณแม่',               'category' => 'ส่วนตัว',  'priority' => 'low',    'due' => '2026-12-03 20:00', 'done' => false],
    ['id' => 12, 'title' => 'Review code ของทีม',         'category' => 'ทำงาน',    'priority' => 'medium', 'due' => '2026-12-05 15:00', 'done' => false],
];

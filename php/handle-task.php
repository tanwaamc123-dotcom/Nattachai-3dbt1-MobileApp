<?php
/* =========================================================
 * handle-task.php — รับฟอร์ม "เพิ่มงาน" (task-form.html) แล้วบันทึกลงฐานข้อมูล
 * ขั้นตอน: รับค่า → ตรวจสอบฝั่ง Server → INSERT (Prepared Statement + Transaction)
 *          → Redirect ไปหน้ารายการ (php/search.php?saved=<id>)
 *
 * สัปดาห์นี้รองรับเฉพาะ "เพิ่ม" (INSERT) — การแก้ไข (UPDATE) และลบ (DELETE) ยังไม่เปิดใช้
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';
require __DIR__ . '/includes/db.php';

const BACK = '../task-form.html';
require_post(BACK);

/* ---------- 1) รับค่า ---------- */
$taskId      = input('task_id');          // มีค่า = โหมดแก้ไข
$title       = input('title');
$description = input('description');
$date        = input('date');
$time        = input('time');
$priority    = input('priority');
$category    = input('category');
$reminder    = input('reminder');
$repeat      = input('repeat');
$subtasks    = input_list('subtasks');
$isEdit      = $taskId !== '';

// การแก้ไขงาน (UPDATE) อยู่นอกขอบเขตสัปดาห์นี้ — ปฏิเสธแทนการแอบสร้างงานใหม่ซ้ำ
if ($isEdit) {
    fail_validation('ยังแก้ไขงานไม่ได้', ['การแก้ไขงานในฐานข้อมูลยังไม่เปิดใช้ในเวอร์ชันนี้ (รองรับเฉพาะการเพิ่มงาน)'], BACK);
}

/* ---------- 2) ตรวจสอบ (ห้ามเชื่อข้อมูลจากฝั่ง Browser) ---------- */
$errors = [];

if ($title === '') {
    $errors[] = 'กรุณาใส่ชื่องาน';
} elseif (text_length($title) > 100) {
    $errors[] = 'ชื่องานต้องไม่เกิน 100 ตัวอักษร';
} elseif (has_control_chars($title)) {
    $errors[] = 'ชื่องานมีอักขระที่ไม่อนุญาต';
}

if (text_length($description) > 500) {
    $errors[] = 'รายละเอียดต้องไม่เกิน 500 ตัวอักษร';
} elseif (has_control_chars($description)) {
    $errors[] = 'รายละเอียดมีอักขระที่ไม่อนุญาต';
}

if ($date !== '' && !valid_date($date)) {
    $errors[] = 'รูปแบบวันที่ไม่ถูกต้อง';
}
if ($time !== '' && !valid_time($time)) {
    $errors[] = 'รูปแบบเวลาไม่ถูกต้อง';
}
// มีเวลา แต่ไม่มีวันที่ = ไม่ครบ
if ($date === '' && $time !== '') {
    $errors[] = 'กรุณาเลือกวันที่ครบกำหนดเมื่อระบุเวลา';
}

// รวมวันที่ + เวลา เป็น due_at ช่องเดียว (ไม่ระบุเวลา = 23:59 ตาม DATABASE.md ข้อ 6.7)
$dueAt = null;
if ($date !== '' && valid_date($date) && ($time === '' || valid_time($time))) {
    $due = DateTime::createFromFormat('Y-m-d H:i', $date . ' ' . ($time !== '' ? $time : '23:59'));
    if ($due !== false) {
        // ห้ามวันเวลาในอดีตเมื่อเพิ่มงานใหม่ (DATABASE.md R-4)
        if ($due < new DateTime('-1 minute')) {
            $errors[] = 'วันเวลาครบกำหนดต้องไม่อยู่ในอดีต';
        }
        $dueAt = $due->format('Y-m-d H:i:00');
    }
}

// ค่าที่เลือกจากตัวเลือก ต้องเป็นค่าที่เรากำหนดไว้เท่านั้น (whitelist ตรงกับ ENUM ในฐานข้อมูล)
$priorities = ['high', 'medium', 'low'];
$reminders  = ['none', '15m', '1h', '1d'];
$repeats    = ['none', 'daily', 'weekly', 'monthly'];

if (!in_array($priority, $priorities, true)) {
    $errors[] = 'ความสำคัญไม่ถูกต้อง';
}
if (!in_array($reminder, $reminders, true)) {
    $errors[] = 'ตัวเลือกแจ้งเตือนไม่ถูกต้อง';
}
if (!in_array($repeat, $repeats, true)) {
    $errors[] = 'ตัวเลือกทำซ้ำไม่ถูกต้อง';
}
if ($repeat !== 'none' && $date === '') {
    $errors[] = 'กรุณาเลือกวันที่ครบกำหนดเมื่อตั้งให้ทำซ้ำ';
}
// ไม่มีกำหนดส่ง → ไม่มีอะไรให้เตือน (เหมือนโหมด localStorage ใน task-form.js)
if ($dueAt === null) {
    $reminder = 'none';
}

// หมวดหมู่: ว่าง = ไม่มีหมวด / ต้องเป็นเลขรหัส category_id
$categoryId = null;
if ($category !== '') {
    if (preg_match('/^[1-9][0-9]{0,9}$/', $category) !== 1) {
        $errors[] = 'หมวดหมู่ไม่ถูกต้อง';
    } else {
        $categoryId = (int) $category;
    }
}

if (count($subtasks) > 20) {
    $errors[] = 'งานย่อยมีได้ไม่เกิน 20 รายการ';
}
// งานย่อยห้ามซ้ำกัน (ไม่สนตัวพิมพ์เล็ก/ใหญ่)
$lowered = array_map(fn(string $s): string => mb_strtolower($s, 'UTF-8'), $subtasks);
if (count($lowered) !== count(array_unique($lowered))) {
    $errors[] = 'มีงานย่อยที่ชื่อซ้ำกัน';
}
foreach ($subtasks as $i => $sub) {
    if (text_length($sub) > 100) {
        $errors[] = 'งานย่อยข้อที่ ' . ($i + 1) . ' ยาวเกิน 100 ตัวอักษร';
    } elseif (has_control_chars($sub)) {
        $errors[] = 'งานย่อยข้อที่ ' . ($i + 1) . ' มีอักขระที่ไม่อนุญาต';
    }
}

/* ---------- 3) ตรวจกับฐานข้อมูล + บันทึก ---------- */
try {
    $pdo    = db();
    $userId = current_user_id();

    // หมวดหมู่ต้องเป็นของผู้ใช้คนนี้เท่านั้น (DATABASE.md R-2)
    if ($categoryId !== null) {
        $stmt = $pdo->prepare('SELECT 1 FROM categories WHERE category_id = ? AND user_id = ?');
        $stmt->execute([$categoryId, $userId]);
        if ($stmt->fetchColumn() === false) {
            $errors[] = 'ไม่พบหมวดหมู่ที่เลือก';
        }
    }

    if ($errors) {
        fail_validation('ข้อมูลงานไม่ถูกต้อง', $errors, BACK);
    }

    // งาน + งานย่อย ต้องสำเร็จพร้อมกัน ถ้าพังกลางทางให้ยกเลิกทั้งหมด
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        'INSERT INTO tasks (user_id, category_id, title, description, due_at, priority, reminder, repeat_rule)
         VALUES (:user_id, :category_id, :title, :description, :due_at, :priority, :reminder, :repeat_rule)'
    );
    $stmt->execute([
        ':user_id'     => $userId,
        ':category_id' => $categoryId,
        ':title'       => $title,
        ':description' => $description === '' ? null : $description,
        ':due_at'      => $dueAt,
        ':priority'    => $priority,
        ':reminder'    => $reminder,
        ':repeat_rule' => $repeat,
    ]);
    $newId = (int) $pdo->lastInsertId();

    if ($subtasks) {
        $stmt = $pdo->prepare('INSERT INTO subtasks (task_id, title, sort_order) VALUES (?, ?, ?)');
        foreach ($subtasks as $i => $sub) {
            $stmt->execute([$newId, $sub, $i + 1]);
        }
    }

    $pdo->commit();
} catch (PDOException | RuntimeException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fail_database($e, BACK);
}

/* ---------- 4) สำเร็จ → ไปหน้ารายการ (PRG กันส่งซ้ำเมื่อรีเฟรช) ---------- */
redirect_to('search.php?saved=' . $newId);

<?php
/* =========================================================
 * handle-task.php — รับฟอร์ม "เพิ่ม / แก้ไขงาน" (task-form.html)
 * ขั้นตอน: รับค่า → ตรวจสอบฝั่ง Server → แสดงผล (ยังไม่บันทึก)
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';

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
// ห้ามวันเวลาในอดีตเมื่อ "เพิ่ม" งานใหม่ (ตอนแก้ไขอนุญาต)
if (!$isEdit && $date !== '' && valid_date($date)) {
    $dueText = $date . ' ' . ($time !== '' && valid_time($time) ? $time : '23:59');
    $due = DateTime::createFromFormat('Y-m-d H:i', $dueText);
    if ($due !== false && $due < new DateTime('-1 minute')) {
        $errors[] = 'วันเวลาครบกำหนดต้องไม่อยู่ในอดีต';
    }
}

// ค่าที่เลือกจากตัวเลือก ต้องเป็นค่าที่เรากำหนดไว้เท่านั้น (whitelist)
$priorityLabels = ['high' => 'สูง', 'medium' => 'กลาง', 'low' => 'ต่ำ'];
$reminderLabels = ['none' => 'ไม่แจ้งเตือน', '15m' => 'ก่อน 15 นาที', '1h' => 'ก่อน 1 ชั่วโมง', '1d' => 'ก่อน 1 วัน'];
$repeatLabels   = ['none' => 'ไม่ทำซ้ำ', 'daily' => 'ทุกวัน', 'weekly' => 'ทุกสัปดาห์', 'monthly' => 'ทุกเดือน'];

if (!isset($priorityLabels[$priority])) {
    $errors[] = 'ความสำคัญไม่ถูกต้อง';
}
if (!isset($reminderLabels[$reminder])) {
    $errors[] = 'ตัวเลือกแจ้งเตือนไม่ถูกต้อง';
}
if (!isset($repeatLabels[$repeat])) {
    $errors[] = 'ตัวเลือกทำซ้ำไม่ถูกต้อง';
}
if ($repeat !== 'none' && $date === '') {
    $errors[] = 'กรุณาเลือกวันที่ครบกำหนดเมื่อตั้งให้ทำซ้ำ';
}
// หมวดหมู่เป็นรหัส (เช่น c_study) — ยังไม่มีฐานข้อมูลจึงตรวจได้แค่รูปแบบ
if ($category !== '' && !valid_id($category)) {
    $errors[] = 'รหัสหมวดหมู่ไม่ถูกต้อง';
}
if ($taskId !== '' && !valid_id($taskId)) {
    $errors[] = 'รหัสงานไม่ถูกต้อง';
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
    }
}

if ($errors) {
    fail_validation('ข้อมูลงานไม่ถูกต้อง', $errors, BACK);
}

/* ---------- 3) แสดงผล ---------- */
$rows = [
    'ชื่องาน'      => $title,
    'รายละเอียด'   => $description,
    'วันที่ครบกำหนด' => $date,
    'เวลา'         => $time,
    'ความสำคัญ'    => $priorityLabels[$priority],
    'หมวดหมู่ (รหัส)' => $category,
    'แจ้งเตือน'    => $reminderLabels[$reminder],
    'ทำซ้ำ'        => $repeatLabels[$repeat],
];
$body = not_saved_notice()
      . '<p class="muted">ข้อมูล' . ($isEdit ? 'แก้ไข' : 'เพิ่ม') . 'งานที่ได้รับ ผ่านการตรวจสอบฝั่ง Server แล้ว:</p>'
      . render_rows($rows)
      . '<section class="detail-block"><h3>งานย่อย (' . count($subtasks) . ')</h3>';

if ($subtasks) {
    $body .= '<ol>';
    foreach ($subtasks as $sub) {
        $body .= '<li>' . e($sub) . '</li>';
    }
    $body .= '</ol>';
} else {
    $body .= '<p class="muted">(ไม่มีงานย่อย)</p>';
}
$body .= '</section>';

render_page('ได้รับข้อมูลงานแล้ว', $body, BACK);

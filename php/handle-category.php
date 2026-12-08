<?php
/* =========================================================
 * handle-category.php — รับฟอร์ม "เพิ่มหมวดหมู่" (categories.html) แล้วบันทึกลงตาราง categories
 * สัปดาห์นี้รองรับเฉพาะ INSERT (ยังไม่มีแก้ไข/ลบ)
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';
require __DIR__ . '/includes/db.php';

const BACK = '../categories.html';
require_post(BACK);

$name  = input('name');
$color = strtoupper(input('color'));

// สีที่อนุญาต ต้องตรงกับตัวเลือก 6 สีในหน้า categories.html และ CHECK ในฐานข้อมูล
$colors = [
    '#3B6FE0' => 'น้ำเงิน', '#E39B2D' => 'ส้ม', '#3E9E6A' => 'เขียว',
    '#D64545' => 'แดง',     '#8E6BD8' => 'ม่วง', '#2BB3C0' => 'ฟ้าอมเขียว',
];

$errors = [];
if ($name === '') {
    $errors[] = 'กรุณาใส่ชื่อหมวดหมู่';
} elseif (text_length($name) > 30) {
    $errors[] = 'ชื่อหมวดหมู่ต้องไม่เกิน 30 ตัวอักษร';
} elseif (has_control_chars($name)) {
    $errors[] = 'ชื่อหมวดหมู่มีอักขระที่ไม่อนุญาต';
}
if ($color === '') {
    $errors[] = 'กรุณาเลือกสี';
} elseif (!isset($colors[$color])) {
    $errors[] = 'สีที่เลือกไม่ถูกต้อง';
}
if ($errors) {
    fail_validation('ข้อมูลหมวดหมู่ไม่ถูกต้อง', $errors, BACK);
}

try {
    $pdo    = db();
    $userId = current_user_id();

    // ชื่อซ้ำในผู้ใช้คนเดียวกันไม่ได้ (ไม่สนตัวพิมพ์ — collation utf8mb4_unicode_ci)
    $stmt = $pdo->prepare('SELECT 1 FROM categories WHERE user_id = ? AND name = ?');
    $stmt->execute([$userId, $name]);
    if ($stmt->fetchColumn() !== false) {
        fail_validation('ข้อมูลหมวดหมู่ไม่ถูกต้อง', ['มีหมวดหมู่ชื่อนี้อยู่แล้ว'], BACK);
    }

    $stmt = $pdo->prepare('INSERT INTO categories (user_id, name, color) VALUES (?, ?, ?)');
    $stmt->execute([$userId, $name, $color]);
    $newId = (int) $pdo->lastInsertId();

    // อ่านกลับจากฐานข้อมูลเพื่อยืนยันว่าบันทึกจริง
    $stmt = $pdo->prepare('SELECT category_id, name, color FROM categories WHERE category_id = ? AND user_id = ?');
    $stmt->execute([$newId, $userId]);
    $row = $stmt->fetch();
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {          // UNIQUE ชน (กรณีส่งพร้อมกัน 2 ครั้ง)
        fail_validation('ข้อมูลหมวดหมู่ไม่ถูกต้อง', ['มีหมวดหมู่ชื่อนี้อยู่แล้ว'], BACK);
    }
    fail_database($e, BACK);
} catch (RuntimeException $e) {
    fail_database($e, BACK);
}

$body = '<div class="notice-bar" role="status">บันทึกหมวดหมู่ลงฐานข้อมูลแล้ว (รหัส #' . (int) $row['category_id'] . ')</div>'
      . render_rows(['ชื่อหมวดหมู่' => $row['name'], 'สี' => $colors[$row['color']] . ' (' . $row['color'] . ')'])
      . '<p>ตัวอย่างป้าย: <span class="chip chip-cat" style="--c:' . e($row['color']) . '">' . e($row['name']) . '</span></p>'
      . '<p class="muted">หมวดหมู่นี้เลือกได้ในฟอร์ม <a class="btn-link" href="../task-form.html">เพิ่มงาน</a></p>';

render_page('บันทึกหมวดหมู่แล้ว', $body, BACK);

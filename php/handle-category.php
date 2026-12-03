<?php
/* =========================================================
 * handle-category.php — รับฟอร์ม "เพิ่มหมวดหมู่" (categories.html)
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';

const BACK = '../categories.html';
require_post(BACK);

$name  = input('name');
$color = input('color');

// สีที่อนุญาต ต้องตรงกับตัวเลือก 6 สีในหน้า categories.html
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
} elseif (!isset($colors[strtoupper($color)])) {
    $errors[] = 'สีที่เลือกไม่ถูกต้อง';
}
// หมายเหตุ: การตรวจ "ชื่อซ้ำ" ทำไม่ได้จนกว่าจะมีที่เก็บข้อมูลฝั่ง Server

if ($errors) {
    fail_validation('ข้อมูลหมวดหมู่ไม่ถูกต้อง', $errors, BACK);
}

$hex = strtoupper($color);
$body = not_saved_notice()
      . render_rows(['ชื่อหมวดหมู่' => $name, 'สี' => $colors[$hex] . ' (' . $hex . ')'])
      . '<p>ตัวอย่างป้าย: <span class="chip chip-cat" style="--c:' . e($hex) . '">' . e($name) . '</span></p>';

render_page('ได้รับข้อมูลหมวดหมู่แล้ว', $body, BACK);

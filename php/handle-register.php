<?php
/* =========================================================
 * handle-register.php — รับฟอร์ม "สมัครสมาชิก" (index.html)
 * หมายเหตุ: ยังไม่สร้างบัญชีจริง และไม่เก็บ/แสดงรหัสผ่าน
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';

const BACK = '../index.html#register';
require_post(BACK);

$name     = input('name');
$email    = input('email');
$password = $_POST['password'] ?? '';   // รหัสผ่าน "ไม่ trim" เพราะช่องว่างอาจเป็นส่วนหนึ่งของรหัส
$confirm  = $_POST['confirm'] ?? '';
$password = is_string($password) ? $password : '';
$confirm  = is_string($confirm) ? $confirm : '';

$errors = [];

if ($name === '') {
    $errors[] = 'กรุณากรอกชื่อ-นามสกุล';
} elseif (text_length($name) < 2 || text_length($name) > 60) {
    $errors[] = 'ชื่อต้องยาว 2–60 ตัวอักษร';
} elseif (has_control_chars($name)) {
    $errors[] = 'ชื่อมีอักขระที่ไม่อนุญาต';
}

if ($email === '') {
    $errors[] = 'กรุณากรอกอีเมล';
} elseif (strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    $errors[] = 'รูปแบบอีเมลไม่ถูกต้อง';
}

if ($password === '') {
    $errors[] = 'กรุณาตั้งรหัสผ่าน';
} else {
    if (strlen($password) < 8) {
        $errors[] = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
    }
    if (!preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        $errors[] = 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
    }
    if (strlen($password) > 128) {
        $errors[] = 'รหัสผ่านยาวเกินไป';
    }
}
if ($confirm !== $password) {
    $errors[] = 'รหัสผ่านไม่ตรงกัน';
}

if ($errors) {
    fail_validation('ข้อมูลสมัครสมาชิกไม่ถูกต้อง', $errors, BACK);
}

$body = not_saved_notice()
      . '<p><strong>ยังไม่ได้สร้างบัญชี</strong> — นี่เป็นเพียงการตรวจสอบว่าข้อมูลที่ส่งมาถูกต้อง</p>'
      . render_rows([
          'ชื่อ-นามสกุล' => $name,
          'อีเมล'        => $email,
          'รหัสผ่าน'     => 'ได้รับแล้ว (ไม่แสดงเพื่อความปลอดภัย)',
      ]);

render_page('ข้อมูลสมัครสมาชิกถูกต้อง', $body, '../index.html');

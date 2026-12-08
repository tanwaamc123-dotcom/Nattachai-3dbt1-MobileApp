<?php
/* =========================================================
 * helpers.php — ฟังก์ชันช่วยที่ทุก Form Handler ใช้ร่วมกัน
 *
 *  e()            ป้องกัน XSS ก่อนแสดงข้อความของผู้ใช้ใน HTML
 *  require_post() รับเฉพาะ POST (เปิดไฟล์ตรง ๆ ด้วย GET จะถูกปฏิเสธ)
 *  input()        อ่านค่าจาก $_POST อย่างปลอดภัย
 *  render_page()  สร้างหน้า HTML ผลลัพธ์ในธีมเดียวกับแอป
 * ========================================================= */
declare(strict_types=1);

date_default_timezone_set('Asia/Bangkok');
header('Content-Type: text/html; charset=UTF-8');
header('X-Content-Type-Options: nosniff');   // กัน Browser เดาชนิดไฟล์เอง

/** แปลงอักขระพิเศษ (< > & " ') เป็น HTML entity — ใช้ทุกครั้งที่ echo ข้อมูลผู้ใช้ */
function e(?string $text): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** อนุญาตเฉพาะ POST ถ้าไม่ใช่ให้ตอบ 405 พร้อมลิงก์กลับ */
function require_post(string $backHref): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        return;
    }
    http_response_code(405);
    header('Allow: POST');
    render_page('เปิดหน้านี้ตรง ๆ ไม่ได้', '<p>หน้านี้รับข้อมูลจากฟอร์มเท่านั้น (วิธี POST)</p>', $backHref);
    exit;
}

/** อ่านค่าข้อความจาก $_POST: ตัดช่องว่างหัวท้าย และทิ้งค่าที่ไม่ใช่ข้อความ (เช่น array) */
function input(string $key): string
{
    $value = $_POST[$key] ?? '';
    return is_string($value) ? trim($value) : '';
}

/** อ่านค่าแบบรายการ เช่น subtasks[] — ตัดช่องว่างและทิ้งรายการว่าง */
function input_list(string $key): array
{
    $value = $_POST[$key] ?? [];
    if (!is_array($value)) {
        return [];
    }
    $items = [];
    foreach ($value as $item) {
        $item = is_string($item) ? trim($item) : '';
        if ($item !== '') {
            $items[] = $item;
        }
    }
    return $items;
}

/** ตรวจว่ามีอักขระควบคุมที่มองไม่เห็นหรือไม่ (ยกเว้น ขึ้นบรรทัดใหม่/Tab) */
function has_control_chars(string $text): bool
{
    return preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $text) === 1;
}

/** จำนวนตัวอักษรแบบรองรับภาษาไทย (strlen นับเป็นไบต์ ภาษาไทยจะนับเกิน) */
function text_length(string $text): int
{
    return mb_strlen($text, 'UTF-8');
}

/** ตรวจวันที่รูปแบบ YYYY-MM-DD ว่าเป็นวันที่ที่มีจริง (เช่น 2026-02-30 จะไม่ผ่าน) */
function valid_date(string $text): bool
{
    $d = DateTime::createFromFormat('!Y-m-d', $text);
    if ($d === false || $d->format('Y-m-d') !== $text) {
        return false;
    }
    $year = (int) $d->format('Y');
    return $year >= 2000 && $year <= 2100;   // กันปีที่ผิดปกติ เช่น 0001 หรือ 9999
}

/** ตรวจเวลารูปแบบ HH:MM */
function valid_time(string $text): bool
{
    $d = DateTime::createFromFormat('!H:i', $text);
    return $d !== false && $d->format('H:i') === $text;
}

/** ตรวจรหัสอ้างอิง (id) ที่ใช้ได้เฉพาะ ตัวอักษร ตัวเลข _ - */
function valid_id(string $text): bool
{
    return preg_match('/^[A-Za-z0-9_-]{1,40}$/', $text) === 1;
}

/**
 * แสดงตารางข้อมูลที่ผู้ใช้ส่งมา
 * @param array<string,string> $rows  [ป้ายชื่อ => ค่า]  ค่าทุกตัวผ่าน e() เสมอ
 */
function render_rows(array $rows): string
{
    $html = '<dl class="info-list">';
    foreach ($rows as $label => $value) {
        $shown = $value === '' ? '<span class="muted">(ไม่ได้กรอก)</span>' : nl2br(e($value));
        $html .= '<div><dt>' . e($label) . '</dt><dd>' . $shown . '</dd></div>';
    }
    return $html . '</dl>';
}

/**
 * ข้อความเตือนว่า "ยังไม่ได้บันทึก" — แสดงทุกหน้าผลลัพธ์เพื่อไม่ให้เข้าใจผิดว่าข้อมูลถูกเก็บแล้ว
 */
function not_saved_notice(): string
{
    return '<div class="notice-bar" role="note">ระบบรับและตรวจสอบข้อมูลนี้แล้วเท่านั้น '
         . '<strong>ยังไม่ได้บันทึกลงที่ใด</strong> (ยังไม่มีฐานข้อมูล ข้อมูลจะหายเมื่อปิดหน้านี้)</div>';
}

/** แสดงรายการข้อผิดพลาดจากการตรวจสอบ */
function render_errors(array $errors): string
{
    $html = '<div class="form-alert" role="alert"><ul>';
    foreach ($errors as $message) {
        $html .= '<li>' . e($message) . '</li>';
    }
    return $html . '</ul></div>';
}

/**
 * สร้างหน้า HTML ทั้งหน้า ใช้ CSS เดิมของแอป (ไม่เปลี่ยน UI)
 * $bodyHtml ต้องเป็น HTML ที่ผ่าน e() มาแล้วเท่านั้น
 */
function render_page(string $title, string $bodyHtml, string $backHref): void
{
    $backHref = e($backHref);
    echo <<<HTML
<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#3B6FE0">
  <title>TaskMate — {$title}</title>
  <link rel="stylesheet" href="../css/style.css">
</head>
<body class="no-nav">
  <div class="app-shell no-nav">
    <header class="topbar topbar--sub">
      <a class="btn-link" href="{$backHref}">&lsaquo; ย้อนกลับ</a>
      <h1>{$title}</h1>
      <span></span>
    </header>
    <main class="content narrow" id="main">
      {$bodyHtml}
      <div class="btn-row"><a class="btn btn-primary btn-block" href="{$backHref}">กลับไปที่ฟอร์ม</a></div>
    </main>
  </div>
</body>
</html>
HTML;
}

/** Post/Redirect/Get: หลังบันทึกสำเร็จให้ไปหน้าอื่นด้วย 303 กดรีเฟรชแล้วไม่บันทึกซ้ำ */
function redirect_to(string $url): void
{
    header('Location: ' . $url, true, 303);
    exit;
}

/** ตอบ 422 พร้อมรายการข้อผิดพลาด แล้วจบการทำงาน */
function fail_validation(string $title, array $errors, string $backHref): void
{
    http_response_code(422);
    render_page($title, render_errors($errors), $backHref);
    exit;
}

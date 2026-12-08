<?php
/* =========================================================
 * db.php — เชื่อมต่อ MySQL/MariaDB ด้วย PDO (ใช้ร่วมกันทุกไฟล์)
 *
 *  db()              คืน PDO ตัวเดียวทั้ง request (เชื่อมต่อครั้งแรกที่เรียก)
 *  current_user_id() ผู้ใช้ที่ใช้งานอยู่ (ชั่วคราว: จาก config จนกว่าจะมี Login)
 *  fail_database()   แสดงหน้าข้อผิดพลาดแบบไม่เปิดเผยรายละเอียดภายใน
 *
 * ค่าเชื่อมต่ออ่านจาก php/config/database.local.php (ไม่อยู่ใน git)
 * ========================================================= */
declare(strict_types=1);

/** อ่านไฟล์ตั้งค่า — ถ้าไม่มีไฟล์ .local ให้บอกวิธีแก้ (ไม่ใช้ค่าตัวอย่างเพราะเชื่อมต่อไม่ได้อยู่แล้ว) */
function db_config(): array
{
    static $config = null;
    if ($config === null) {
        $file = __DIR__ . '/../config/database.local.php';
        if (!is_file($file)) {
            throw new RuntimeException('ไม่พบ php/config/database.local.php — คัดลอกจาก database.example.php แล้วแก้ค่า');
        }
        $config = require $file;
    }
    return $config;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $c   = db_config();
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], (int) $c['port'], $c['dbname']);

    $pdo = new PDO($dsn, $c['username'], $c['password'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION, // ผิดพลาด = โยน Exception (ไม่เงียบ)
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,                  // ใช้ Prepared Statement จริงของ MySQL
    ]);
    // เวลาให้ตรงกับ PHP (Asia/Bangkok) และเปิด strict mode: ข้อมูลยาวเกิน/ENUM ผิด → error แทนการตัดทิ้ง (DATABASE.md R-7)
    $pdo->exec("SET time_zone = '+07:00'");
    $pdo->exec("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
    return $pdo;
}

/**
 * ผู้ใช้ปัจจุบัน — ชั่วคราวใช้ค่า app_user_id จาก config เพราะยังไม่ทำ Login
 * ห้ามรับ user_id จากฟอร์มเด็ดขาด (DATABASE.md R-1)
 */
function current_user_id(): int
{
    return (int) (db_config()['app_user_id'] ?? 0);
}

/** บันทึกรายละเอียดลง error log ของ Apache แล้วแสดงข้อความทั่วไปให้ผู้ใช้ (ไม่โชว์ SQL/รหัสผ่าน) */
function fail_database(Throwable $e, string $backHref): void
{
    error_log('[TaskMate DB] ' . $e->getMessage());
    http_response_code(500);
    render_page('เชื่อมต่อฐานข้อมูลไม่สำเร็จ',
        '<div class="form-alert" role="alert"><p>ระบบไม่สามารถติดต่อฐานข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง</p></div>'
        . '<p class="muted">ผู้ดูแล: ตรวจว่าเปิด MySQL ใน XAMPP แล้ว และค่าใน php/config/database.local.php ถูกต้อง</p>',
        $backHref);
    exit;
}

/** escape อักขระพิเศษของ LIKE (% _ \) เพื่อให้ค้นหาตามตัวอักษรจริง */
function like_escape(string $text): string
{
    return addcslashes($text, '%_\\');
}

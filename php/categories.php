<?php
/* =========================================================
 * categories.php — ส่งรายการหมวดหมู่ของผู้ใช้จากฐานข้อมูลเป็น JSON
 * ใช้เติม <select name="category"> ใน task-form.html ให้ค่าเป็น category_id จริง
 *   GET php/categories.php → [{"id":1,"name":"เรียน","color":"#3B6FE0"}, ...]
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';
require __DIR__ . '/includes/db.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');

try {
    $stmt = db()->prepare('SELECT category_id AS id, name, color FROM categories WHERE user_id = ? ORDER BY category_id');
    $stmt->execute([current_user_id()]);
    $rows = array_map(
        fn(array $r): array => ['id' => (int) $r['id'], 'name' => $r['name'], 'color' => $r['color']],
        $stmt->fetchAll()
    );
    // JSON_HEX_* = escape < > & ' " เผื่อมีคนนำไปแทรกใน HTML ตรง ๆ
    echo json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
} catch (PDOException | RuntimeException $e) {
    error_log('[TaskMate DB] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'database_unavailable']);
}

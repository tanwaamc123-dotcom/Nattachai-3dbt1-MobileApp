<?php
/* =========================================================
 * search.php — รายการงาน + ค้นหา จากฐานข้อมูล (ตาราง tasks + categories)
 *  (เดิมอ่านจาก PHP Array php/data/tasks.php — เก็บไฟล์เดิมไว้ ไม่ได้ลบ)
 *
 *  GET search.php?saved=ID         → แสดงข้อความ "บันทึกแล้ว" หลังเพิ่มงานจาก task-form.html
 *  GET search.php?q=ค่า            → หน้าเต็ม (ใช้ได้แม้ปิด JavaScript)
 *  GET search.php?q=ค่า&partial=1  → ส่งเฉพาะรายการผลลัพธ์ (ให้ js/search-live.js สลับในหน้า)
 *
 * หลักการค้นหา:
 *  - ค้นจาก "ชื่องาน" เท่านั้น ไม่ต้องพิมพ์ครบทั้งคำ (partial match)
 *  - ไม่สนตัวพิมพ์เล็ก/ใหญ่ (Review = review)
 *  - พิมพ์หลายคำคั่นด้วยเว้นวรรค = ชื่อต้องมี "ทุกคำ" (เช่น "ส่ง รายงาน")
 * ========================================================= */
declare(strict_types=1);
require __DIR__ . '/includes/helpers.php';
require __DIR__ . '/includes/db.php';

const MAX_QUERY = 50;
const MAX_ROWS  = 200;   // ข้อมูลส่วนตัวต่อคนมีไม่กี่ร้อยแถว จำกัดไว้กันหน้าใหญ่เกิน

/** อ่าน ?q= อย่างปลอดภัย: ต้องเป็นข้อความ, ตัดช่องว่าง, จำกัดความยาว */
function read_query(): string
{
    $q = $_GET['q'] ?? '';
    if (!is_string($q)) {
        return '';
    }
    $q = preg_replace('/\s+/u', ' ', trim($q)) ?? '';
    return mb_substr($q, 0, MAX_QUERY, 'UTF-8');
}

/**
 * ค้นหาจากฐานข้อมูล: คืนงานของผู้ใช้ที่ชื่อมี "ทุกคำ" ของ $query
 *  - ทุกคำเป็น placeholder (?) ของ Prepared Statement ไม่ต่อข้อความผู้ใช้ลง SQL
 *  - LIKE + utf8mb4_unicode_ci = ไม่สนตัวพิมพ์เล็ก/ใหญ่ และรองรับภาษาไทย
 *  - เรียง: ค้างก่อนเสร็จ → ความสำคัญ สูง/กลาง/ต่ำ → กำหนดส่งใกล้ก่อน (ไม่มีกำหนดอยู่ท้าย)
 */
function search_tasks(PDO $pdo, int $userId, string $query): array
{
    $sql = "SELECT t.task_id AS id, t.title, t.priority, t.due_at AS due, t.is_done AS done,
                   COALESCE(c.name, 'ไม่มีหมวด') AS category
            FROM tasks t
            LEFT JOIN categories c ON c.category_id = t.category_id
            WHERE t.user_id = ?";
    $params = [$userId];

    foreach ($query === '' ? [] : explode(' ', $query) as $word) {
        $sql .= " AND t.title LIKE ?";
        $params[] = '%' . like_escape($word) . '%';
    }
    $sql .= " ORDER BY t.is_done, FIELD(t.priority, 'high', 'medium', 'low'), t.due_at IS NULL, t.due_at, t.task_id DESC
              LIMIT " . MAX_ROWS;

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

/** งานที่เพิ่งบันทึก (จาก ?saved=ID) — ดึงจากฐานข้อมูลจริงเพื่อยืนยันว่าบันทึกสำเร็จ */
function find_saved_task(PDO $pdo, int $userId): ?array
{
    $id = $_GET['saved'] ?? '';
    if (!is_string($id) || preg_match('/^[1-9][0-9]{0,9}$/', $id) !== 1) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT task_id, title FROM tasks WHERE task_id = ? AND user_id = ?');
    $stmt->execute([(int) $id, $userId]);
    return $stmt->fetch() ?: null;
}

/** แสดงชื่องานโดยเน้นส่วนที่ตรงด้วย <mark> — escape ทุกชิ้นก่อนต่อ HTML */
function highlight(string $title, string $query): string
{
    if ($query === '') {
        return e($title);
    }
    $quoted  = array_map(fn(string $w): string => preg_quote($w, '/'), explode(' ', $query));
    $pattern = '/(' . implode('|', $quoted) . ')/iu';
    $parts   = preg_split($pattern, $title, -1, PREG_SPLIT_DELIM_CAPTURE);
    if ($parts === false) {
        return e($title);
    }
    $html = '';
    foreach ($parts as $i => $part) {
        $html .= $i % 2 === 1 ? '<mark>' . e($part) . '</mark>' : e($part);   // index คี่ = ส่วนที่ตรง
    }
    return $html;
}

function render_results(array $results, string $query): string
{
    $priority = ['high' => 'สูง', 'medium' => 'กลาง', 'low' => 'ต่ำ'];
    $html = '<p class="muted" aria-live="polite">พบ ' . count($results) . ' งาน'
          . ($query !== '' ? ' สำหรับ “' . e($query) . '”' : '') . '</p>';

    if (!$results) {
        return $html . '<ul class="task-list"><li class="empty-state"><p class="empty-title">ไม่พบงานที่ตรงกับคำค้นหา</p>'
             . '<p class="empty-hint">ลองพิมพ์ให้สั้นลง เช่น 2–3 ตัวอักษรแรก</p></li></ul>';
    }

    $html .= '<ul class="task-list">';
    foreach ($results as $t) {
        $p = $t['priority'];
        $html .= '<li><article class="task-card prio-' . e($p) . ($t['done'] ? ' is-done' : '') . '">'
               . '<div class="task-main" style="padding-left:12px">'
               . '<span class="task-title">' . highlight($t['title'], $query) . '</span>'
               . '<span class="task-meta"><span>' . e($t['due'] !== null ? date('j/n/Y H:i', strtotime($t['due'])) : 'ไม่มีกำหนดส่ง') . '</span>'
               . ($t['done'] ? '<span class="sep">|</span><span class="text-success">เสร็จแล้ว</span>' : '') . '</span></div>'
               . '<span class="task-tags"><span class="chip">' . e($t['category']) . '</span>'
               . '<span class="prio-badge prio-badge-' . e($p) . '">' . e($priority[$p] ?? '') . '</span></span>'
               . '</article></li>';
    }
    return $html . '</ul>';
}

$query = read_query();
$partial = ($_GET['partial'] ?? '') === '1';
try {
    $pdo     = db();
    $userId  = current_user_id();
    $results = search_tasks($pdo, $userId, $query);
    $saved   = $partial ? null : find_saved_task($pdo, $userId);
} catch (PDOException | RuntimeException $e) {
    if ($partial) {                       // live search: ตอบสั้น ๆ ให้ JS คงผลเดิมไว้
        error_log('[TaskMate DB] ' . $e->getMessage());
        http_response_code(500);
        exit;
    }
    fail_database($e, '../tasks.html');
}

// โหมดเฉพาะผลลัพธ์ สำหรับ live search
if ($partial) {
    echo render_results($results, $query);
    exit;
}
?>
<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#3B6FE0">
  <title>TaskMate — ค้นหางาน</title>
  <link rel="stylesheet" href="../css/style.css">
  <style>mark { background: #FFE9A8; color: inherit; border-radius: 3px; padding: 0 1px; }</style>
</head>
<body class="no-nav">
  <div class="app-shell no-nav">
    <header class="topbar topbar--sub">
      <a class="btn-link" href="../tasks.html">&lsaquo; ย้อนกลับ</a>
      <h1>ค้นหางาน</h1>
      <span></span>
    </header>

    <main class="content narrow" id="main">
      <?php if ($saved): ?>
        <div class="notice-bar" role="status">บันทึกงาน “<?= e($saved['title']) ?>” ลงฐานข้อมูลแล้ว (รหัสงาน #<?= (int) $saved['task_id'] ?>)</div>
      <?php endif; ?>
      <form method="get" action="search.php" role="search" id="search-form">
        <div class="search-row">
          <div class="search-box">
            <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <label for="q" class="sr-only">ค้นหาจากชื่องาน</label>
            <input type="search" id="q" name="q" value="<?= e($query) ?>" maxlength="<?= MAX_QUERY ?>"
                   placeholder="พิมพ์ส่วนหนึ่งของชื่องาน เช่น ส่ง" autocomplete="off" enterkeyhint="search" autofocus>
          </div>
          <button type="submit" class="btn btn-primary">ค้นหา</button>
        </div>
      </form>
      <p class="hint" style="text-align:left">ค้นจากชื่องาน • ไม่ต้องพิมพ์ครบคำ • พิมพ์หลายคำเว้นวรรคได้ (ต้องตรงทุกคำ)</p>

      <div id="results" style="margin-top:16px"><?= render_results($results, $query) ?></div>
      <p class="note">ข้อมูลจากฐานข้อมูล MySQL (ตาราง tasks) • <a class="btn-link" href="../task-form.html">+ เพิ่มงานใหม่</a></p>
    </main>
  </div>
  <script src="../js/search-live.js"></script>
</body>
</html>

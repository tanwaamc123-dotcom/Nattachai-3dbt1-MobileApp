<?php
/* =========================================================
 * search.php — ค้นหางานจาก PHP Array (ไม่ใช้ฐานข้อมูล)
 *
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

const MAX_QUERY = 50;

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
 * ค้นหา: คืนงานที่ชื่อมีทุกคำของ $query
 * mb_stripos = หาแบบไม่สนตัวพิมพ์และรองรับภาษาไทย (strpos นับเป็นไบต์ ใช้ไม่ได้)
 */
function search_tasks(array $tasks, string $query): array
{
    $words = $query === '' ? [] : explode(' ', $query);
    if (!$words) {
        return $tasks;           // ไม่ได้พิมพ์อะไร = แสดงทั้งหมด
    }
    return array_values(array_filter($tasks, function (array $task) use ($words): bool {
        foreach ($words as $word) {
            if (mb_stripos($task['title'], $word, 0, 'UTF-8') === false) {
                return false;
            }
        }
        return true;
    }));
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
               . '<span class="task-meta"><span>' . e(date('j/n/Y H:i', strtotime($t['due']))) . '</span>'
               . ($t['done'] ? '<span class="sep">|</span><span class="text-success">เสร็จแล้ว</span>' : '') . '</span></div>'
               . '<span class="task-tags"><span class="chip">' . e($t['category']) . '</span>'
               . '<span class="prio-badge prio-badge-' . e($p) . '">' . e($priority[$p] ?? '') . '</span></span>'
               . '</article></li>';
    }
    return $html . '</ul>';
}

$tasks   = require __DIR__ . '/data/tasks.php';
$query   = read_query();
$results = search_tasks($tasks, $query);

// โหมดเฉพาะผลลัพธ์ สำหรับ live search
if (($_GET['partial'] ?? '') === '1') {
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
      <p class="note">ข้อมูลตัวอย่างจาก PHP Array (php/data/tasks.php) ไม่ใช่ข้อมูลที่บันทึกไว้ในแอป</p>
    </main>
  </div>
  <script src="../js/search-live.js"></script>
</body>
</html>

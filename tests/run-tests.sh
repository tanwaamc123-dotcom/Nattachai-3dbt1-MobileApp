#!/bin/bash
# =========================================================
# run-tests.sh — ทดสอบการบันทึก/เรียกข้อมูลจริงผ่าน Apache + MariaDB ของ XAMPP
# ใช้: bash tests/run-tests.sh            (ต้องเปิด Apache + MySQL ใน XAMPP ก่อน)
#      BASE=http://localhost/โฟลเดอร์ bash tests/run-tests.sh
# ข้อมูลที่สคริปต์เพิ่ม ขึ้นต้นด้วย [TEST] เพื่อแยกออกจากข้อมูลจริง (ไม่มีการลบข้อมูล)
# =========================================================
BASE="${BASE:-http://localhost/Untitled}"
MYSQL="${MYSQL:-/Applications/XAMPP/xamppfiles/bin/mysql -u root taskmate -N -B}"
RUN=$(date +%H%M%S)
TOMORROW=$(date -v+1d +%F 2>/dev/null || date -d tomorrow +%F)
YESTERDAY=$(date -v-1d +%F 2>/dev/null || date -d yesterday +%F)
PASS=0; FAIL=0

sql()   { $MYSQL -e "$1"; }
count() { sql "SELECT COUNT(*) FROM tasks"; }
check() { # check "รหัส ชื่อ" เงื่อนไข(0=ผ่าน)
  if [ "$2" -eq 0 ]; then PASS=$((PASS+1)); printf "  \033[32mPASS\033[0m %s\n" "$1"
  else FAIL=$((FAIL+1)); printf "  \033[31mFAIL\033[0m %s\n" "$1"; fi
}
post_task() { # คืน "HTTP_CODE LOCATION"
  curl -s -o /tmp/tm_body.html -w "%{http_code} %{redirect_url}" -X POST "$BASE/php/handle-task.php" "$@"
}

echo "== TaskMate DB tests ($BASE) =="

echo "-- การเชื่อมต่อ / ความปลอดภัยไฟล์ตั้งค่า"
CATS=$(curl -s "$BASE/php/categories.php")
echo "$CATS" | grep -q '"เรียน"' && ! echo "$CATS" | grep -q 'Errands'; check "TC-01 เชื่อม DB ได้ + เห็นเฉพาะหมวดของผู้ใช้ 1" $?
CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/php/config/database.local.php")
[ "$CODE" = "403" ]; check "TC-02 เปิดไฟล์ config ผ่านเว็บไม่ได้ (403)" $?

echo "-- หน้ารายการ (SELECT)"
LIST=$(curl -s "$BASE/php/search.php")
echo "$LIST" | grep -q 'ส่งรายงานโครงการ' && ! echo "$LIST" | grep -q 'Finish lab report'; check "TC-03 รายการมาจาก DB และไม่เห็นงานผู้ใช้อื่น" $?
R=$(curl -s -G "$BASE/php/search.php" --data-urlencode "q=ส่ง รายงาน" --data "partial=1")
echo "$R" | grep -q 'พบ 1 งาน'; check "TC-04 ค้นหลายคำ 'ส่ง รายงาน' พบ 1 งาน" $?
R=$(curl -s -G "$BASE/php/search.php" --data-urlencode "q=LAB" --data "partial=1")
echo "$R" | grep -q 'พบ 0 งาน'; check "TC-05 ค้น 'LAB' ไม่เจองานของผู้ใช้ 2" $?
BEFORE=$(count)
R=$(curl -s -G "$BASE/php/search.php" --data-urlencode "q=' OR 1=1 -- " --data "partial=1")
echo "$R" | grep -q 'พบ 0 งาน' && [ "$(count)" = "$BEFORE" ]; check "TC-06 SQL Injection ในช่องค้นหาไม่ได้ผล" $?
R=$(curl -s -G "$BASE/php/search.php" --data-urlencode "q=%" --data "partial=1")
echo "$R" | grep -q 'พบ 0 งาน'; check "TC-07 ค้น '%' ไม่กลายเป็น wildcard" $?

echo "-- เพิ่มงาน (INSERT)"
BEFORE=$(count)
OUT=$(post_task --data-urlencode "title=[TEST] เตรียมสอบปลายภาค $RUN" --data-urlencode "description=อ่านบทที่ 1-5" \
  --data "date=$TOMORROW" --data "time=18:30" --data "priority=high" --data "category=1" --data "reminder=1h" --data "repeat=none" \
  --data-urlencode "subtasks[]=สรุปบทที่ 1" --data-urlencode "subtasks[]=ทำแบบฝึกหัด")
NEWID=$(echo "$OUT" | sed -n 's/.*saved=\([0-9]*\).*/\1/p')
[ "${OUT%% *}" = "303" ] && [ -n "$NEWID" ]; check "TC-08 บันทึกงานถูกต้อง → 303 ไป search.php?saved=$NEWID" $?
ROW=$(sql "SELECT CONCAT_WS('|',user_id,category_id,title,description,due_at,priority,reminder,repeat_rule,is_done) FROM tasks WHERE task_id=${NEWID:-0}")
[ "$ROW" = "1|1|[TEST] เตรียมสอบปลายภาค $RUN|อ่านบทที่ 1-5|$TOMORROW 18:30:00|high|1h|none|0" ]; check "TC-09 ข้อมูลใน DB ตรงกับที่กรอก (ภาษาไทยไม่เพี้ยน)" $?
SUBS=$(sql "SELECT GROUP_CONCAT(title ORDER BY sort_order SEPARATOR ',') FROM subtasks WHERE task_id=${NEWID:-0}")
[ "$SUBS" = "สรุปบทที่ 1,ทำแบบฝึกหัด" ]; check "TC-10 งานย่อย 2 รายการบันทึกตามลำดับ" $?
curl -s "$BASE/php/search.php?saved=$NEWID" | grep -q "ลงฐานข้อมูลแล้ว (รหัสงาน #$NEWID)"; check "TC-11 หน้ารายการแสดงข้อความบันทึกแล้ว + เห็นงานใหม่" $?

OUT=$(post_task --data-urlencode "title=[TEST] ไม่มีกำหนดส่ง $RUN" --data "priority=low" --data "category=" --data "reminder=1d" --data "repeat=none")
ID2=$(echo "$OUT" | sed -n 's/.*saved=\([0-9]*\).*/\1/p')
ROW=$(sql "SELECT CONCAT_WS('|',IFNULL(category_id,'NULL'),IFNULL(due_at,'NULL'),reminder) FROM tasks WHERE task_id=${ID2:-0}")
[ "$ROW" = "NULL|NULL|none" ]; check "TC-12 ไม่มีวันที่/หมวด → NULL และ reminder ถูกตั้งเป็น none" $?

OUT=$(post_task --data-urlencode "title=[TEST] <script>alert(1)</script> $RUN" --data "priority=medium" --data "reminder=none" --data "repeat=none")
ID3=$(echo "$OUT" | sed -n 's/.*saved=\([0-9]*\).*/\1/p')
PAGE=$(curl -s "$BASE/php/search.php?saved=$ID3")
echo "$PAGE" | grep -q '&lt;script&gt;alert(1)&lt;/script&gt;' && ! echo "$PAGE" | grep -q '<script>alert(1)'; check "TC-13 XSS: เก็บข้อความจริง แต่แสดงผลแบบ escape" $?

echo "-- Server-side Validation (ต้องไม่บันทึก)"
reject() { # reject "ชื่อเทส" "ข้อความที่ต้องเจอ" curl-args...
  local name="$1" msg="$2"; shift 2
  local b=$(count); local out=$(post_task "$@")
  [ "${out%% *}" = "422" ] && grep -q "$msg" /tmp/tm_body.html && [ "$(count)" = "$b" ]; check "$name" $?
}
reject "TC-14 ชื่องานว่าง" "กรุณาใส่ชื่องาน" --data "title=" --data "priority=medium" --data "reminder=none" --data "repeat=none"
reject "TC-15 ชื่องาน 101 ตัวอักษร" "ไม่เกิน 100" --data "title=$(printf 'ก%.0s' {1..101})" --data "priority=medium" --data "reminder=none" --data "repeat=none"
reject "TC-16 วันที่ในอดีต" "ไม่อยู่ในอดีต" --data "title=[TEST] past" --data "date=$YESTERDAY" --data "priority=medium" --data "reminder=none" --data "repeat=none"
reject "TC-17 วันที่ไม่มีจริง 2026-02-30" "รูปแบบวันที่" --data "title=[TEST] bad date" --data "date=2026-02-30" --data "priority=medium" --data "reminder=none" --data "repeat=none"
reject "TC-18 priority นอก whitelist" "ความสำคัญไม่ถูกต้อง" --data "title=[TEST] x" --data "priority=urgent" --data "reminder=none" --data "repeat=none"
reject "TC-19 หมวดของผู้ใช้อื่น (id 4)" "ไม่พบหมวดหมู่" --data "title=[TEST] x" --data "category=4" --data "priority=medium" --data "reminder=none" --data "repeat=none"
reject "TC-20 หมวดเป็น SQL" "หมวดหมู่ไม่ถูกต้อง" --data-urlencode "category=1 OR 1=1" --data "title=[TEST] x" --data "priority=medium" --data "reminder=none" --data "repeat=none"
reject "TC-21 ทำซ้ำแต่ไม่มีวันที่" "ทำซ้ำ" --data "title=[TEST] x" --data "priority=medium" --data "reminder=none" --data "repeat=daily"
reject "TC-22 งานย่อยชื่อซ้ำ (ตัวพิมพ์ต่างกัน)" "ชื่อซ้ำ" --data "title=[TEST] x" --data "priority=medium" --data "reminder=none" --data "repeat=none" --data "subtasks[]=Read" --data "subtasks[]=READ"
reject "TC-23 ส่ง task_id (แก้ไข) — ยังไม่รองรับ UPDATE" "ยังไม่เปิดใช้" --data "task_id=1" --data "title=[TEST] edit" --data "priority=medium" --data "reminder=none" --data "repeat=none"
CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/php/handle-task.php")
[ "$CODE" = "405" ]; check "TC-24 เปิด handle-task.php ด้วย GET → 405" $?

echo "-- เพิ่มหมวดหมู่"
CNAME="[TEST] สุขภาพ $RUN"
CODE=$(curl -s -o /tmp/tm_body.html -w "%{http_code}" -X POST "$BASE/php/handle-category.php" --data-urlencode "name=$CNAME" --data-urlencode "color=#3e9e6a")
[ "$CODE" = "200" ] && [ "$(sql "SELECT color FROM categories WHERE user_id=1 AND name='$CNAME'")" = "#3E9E6A" ]; check "TC-25 บันทึกหมวดหมู่ลง DB (สีแปลงเป็นตัวพิมพ์ใหญ่)" $?
curl -s "$BASE/php/categories.php" | grep -q "สุขภาพ $RUN"; check "TC-26 หมวดใหม่โผล่ใน dropdown ของฟอร์มงาน" $?
CODE=$(curl -s -o /tmp/tm_body.html -w "%{http_code}" -X POST "$BASE/php/handle-category.php" --data-urlencode "name=[test] สุขภาพ $RUN" --data-urlencode "color=#3B6FE0")
[ "$CODE" = "422" ] && grep -q "มีหมวดหมู่ชื่อนี้อยู่แล้ว" /tmp/tm_body.html; check "TC-27 ชื่อหมวดซ้ำ (ตัวพิมพ์ต่างกัน) ถูกปฏิเสธ" $?
CODE=$(curl -s -o /tmp/tm_body.html -w "%{http_code}" -X POST "$BASE/php/handle-category.php" --data-urlencode "name=[TEST] bad color" --data-urlencode "color=#000000")
[ "$CODE" = "422" ]; check "TC-28 สีนอก 6 สี ถูกปฏิเสธ" $?

echo "== ผล: ผ่าน $PASS / ไม่ผ่าน $FAIL =="
[ "$FAIL" -eq 0 ]

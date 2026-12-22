<?php
// Read leaderboards: the top ten and the top five of the last 24 hours (from Starbugs)
require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    sp_fail('method', 405);
}
$db = sp_db();
sp_json(['ok' => true, 'scores' => sp_top($db, 10), 'day' => sp_top_day($db, 5)]);

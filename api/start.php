<?php
// Register a new game (from Starbugs): returns the id that level reports and the submission are matched by.
require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';

sp_post_json();
$db = sp_db();
$now = microtime(true);
$ip = sp_ip_hash();

$count = $db->prepare('SELECT COUNT(*) FROM sp_runs WHERE ip_hash = ? AND started > ?');
$count->execute([$ip, $now - 3600]);
if ((int) $count->fetchColumn() >= sp_config()['runs_per_hour']) {
    sp_fail('rate', 429);
}

// Clean up now and then: abandoned games after a day, all game data after a week
if (random_int(1, 50) === 1) {
    $db->prepare("DELETE FROM sp_run_levels WHERE run_id IN (SELECT id FROM sp_runs WHERE started < ?)")->execute([$now - 7 * 86400]);
    $db->prepare("DELETE FROM sp_runs WHERE started < ? OR (status <> 'done' AND started < ?)")->execute([$now - 7 * 86400, $now - 86400]);
}

$id = bin2hex(random_bytes(16));
$db->prepare('INSERT INTO sp_runs (id, started, last_report, ip_hash) VALUES (?, ?, ?, ?)')->execute([$id, $now, $now, $ip]);
sp_json(['ok' => true, 'run' => $id]);

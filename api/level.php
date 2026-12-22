<?php
// Report a completed level (from Starbugs). It is checked against the server time and the rules from
// lib/validate.php; if anything is impossible, the whole game is rejected.
require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/validate.php';

$in = sp_post_json();
$id = sp_run_id($in['run'] ?? null);
$data = sp_gamedata();
$stats = sp_clean_stats($in['stats'] ?? null, $data);
if ($stats === null) {
    sp_fail('bad_request', 400);
}

$db = sp_db();
$now = microtime(true);
$db->beginTransaction();
$q = $db->prepare('SELECT * FROM sp_runs WHERE id = ? FOR UPDATE');
$q->execute([$id]);
$run = $q->fetch();
if (!$run || $run['status'] !== 'active' || $now - $run['started'] > 6 * 3600) {
    $db->rollBack();
    sp_fail('run', 409);
}
$reject = function (string $reason) use ($db, $id) {
    $db->prepare("UPDATE sp_runs SET status = 'rejected', reason = ? WHERE id = ?")->execute([substr($reason, 0, 120), $id]);
    $db->commit();
    sp_reject($reason);
};
if ($stats['level'] !== (int) $run['next_level']) {
    $reject('level');
}
$seconds = ($now - (float) $run['last_report']) * (float) sp_config()['time_scale'];
$errors = sp_level_errors($stats, $data, $seconds, false, (float) sp_config()['min_time_factor']);
if ($errors) {
    $reject(implode(',', $errors));
}
$score = sp_level_score($stats, $data, true);
$db->prepare('INSERT INTO sp_run_levels (run_id, level, score, seconds, stats) VALUES (?, ?, ?, ?, ?)')
    ->execute([$id, $stats['level'], $score, $seconds, json_encode($stats)]);
$db->prepare('UPDATE sp_runs SET next_level = next_level + 1, total = total + ?, last_report = ? WHERE id = ?')
    ->execute([$score, $now, $id]);
$db->commit();
sp_json(['ok' => true, 'score' => $score]);

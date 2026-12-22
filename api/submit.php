<?php
// Enter the result (once per game, from Starbugs): on game over with the score of the unfinished level, on
// victory all levels must have been reported. The server adds up the score itself.
require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/validate.php';

$in = sp_post_json();
$id = sp_run_id($in['run'] ?? null);
$name = sp_clean_name($in['name'] ?? null);
if ($name === null) {
    sp_fail('name', 400);
}
$data = sp_gamedata();
$partial = null;
if (isset($in['partial'])) {
    $partial = sp_clean_stats($in['partial'], $data);
    if ($partial === null) {
        sp_fail('bad_request', 400);
    }
}

$db = sp_db();
$now = microtime(true);
$db->beginTransaction();
$q = $db->prepare('SELECT * FROM sp_runs WHERE id = ? FOR UPDATE');
$q->execute([$id]);
$run = $q->fetch();
if (!$run || $now - $run['started'] > 6 * 3600) {
    $db->rollBack();
    sp_fail('run', 409);
}
if ($run['status'] === 'rejected') {
    $db->rollBack();
    sp_fail('implausible', 422);
}
if ($run['status'] !== 'active') {
    $db->rollBack();
    sp_fail('run', 409);
}
$reject = function (string $reason) use ($db, $id) {
    $db->prepare("UPDATE sp_runs SET status = 'rejected', reason = ? WHERE id = ?")->execute([substr($reason, 0, 120), $id]);
    $db->commit();
    sp_reject($reason);
};

$max = (int) $data['maxLevel'];
$next = (int) $run['next_level'];
$total = (int) $run['total'];
$victory = $partial === null;
if ($victory && $next <= $max) {
    $reject('victory');
}
if ($partial !== null) {
    if ($partial['level'] !== $next) {
        $reject('level');
    }
    $seconds = ($now - (float) $run['last_report']) * (float) sp_config()['time_scale'];
    $errors = sp_level_errors($partial, $data, $seconds, true, (float) sp_config()['min_time_factor']);
    if ($errors) {
        $reject(implode(',', $errors));
    }
    $total += sp_level_score($partial, $data, false);
}

$db->prepare('INSERT INTO sp_scores (run_id, name, score, level, victory, created_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())')
    ->execute([$id, $name, $total, $victory ? $max : $next, $victory ? 1 : 0]);
$db->prepare("UPDATE sp_runs SET status = 'done', total = ? WHERE id = ?")->execute([$total, $id]);
$db->commit();

$rank = $db->prepare('SELECT COUNT(*) FROM sp_scores WHERE score > ?');
$rank->execute([$total]);
sp_json(['ok' => true, 'score' => $total, 'rank' => (int) $rank->fetchColumn() + 1, 'scores' => sp_top($db, 10), 'day' => sp_top_day($db, 5)]);

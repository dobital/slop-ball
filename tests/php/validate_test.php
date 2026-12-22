<?php
// Test the rules of the online leaderboard – without a database. Usage: npm run test:php (creates
// api/gamedata.json and the test cases from the game code first).
require __DIR__ . '/../../api/lib/validate.php';
require __DIR__ . '/../../api/lib/db.php';

$data = json_decode(file_get_contents(__DIR__ . '/../../api/gamedata.json'), true);
$cases = json_decode(file_get_contents(__DIR__ . '/../fixtures/validate-cases.json'), true);
$failed = 0;
$check = function (bool $ok, string $name, string $detail = '') use (&$failed) {
    echo ($ok ? 'ok     ' : 'FEHLER ') . $name . ($ok || $detail === '' ? '' : " – $detail") . "\n";
    if (!$ok) {
        $failed++;
    }
};

// Leaderboards without a database: staged response, the query and the conversion of the rows are checked
class SpFakeDb extends PDO
{
    public $sql = [];
    public function __construct()
    {
    }
    #[\ReturnTypeWillChange]
    public function query($sql, ...$args)
    {
        $this->sql[] = $sql;
        return new class {
            public function fetchAll()
            {
                return [['name' => 'ANNA', 'score' => '1200', 'level' => '3', 'victory' => '0', 'created_at' => '2026-11-07 10:00:00']];
            }
        };
    }
}
$db = new SpFakeDb();
$top = sp_top($db, 10);
$day = sp_top_day($db, 5);
$check($top[0] === ['name' => 'ANNA', 'score' => 1200, 'level' => 3, 'victory' => false, 'date' => '2026-11-07T10:00:00Z'], 'Bestenliste liefert erreichtes Level', json_encode($top));
$check($day === $top, 'Liste der letzten 24 Stunden gleich aufgebaut');
$check(strpos($db->sql[0], 'WHERE') === false && strpos($db->sql[1], 'UTC_TIMESTAMP() - INTERVAL 24 HOUR') !== false && substr($db->sql[1], -7) === 'LIMIT 5', 'nur die Tagesliste ist auf 24 Stunden begrenzt', $db->sql[1]);

foreach ($cases['levels'] as $c) {
    $stats = sp_clean_stats($c['stats'], $data);
    if ($stats === null) {
        $check(false, $c['name'], 'Werte nicht angenommen');
        continue;
    }
    $score = sp_level_score($stats, $data, !$c['partial']);
    $check($score === $c['score'], "{$c['name']}: Punkte wie im Spiel", "$score statt {$c['score']}");
    $errors = sp_level_errors($stats, $data, (float) $c['seconds'], $c['partial']);
    sort($errors);
    $want = $c['errors'];
    sort($want);
    $check($errors === $want, "{$c['name']}: " . ($want ? implode(', ', $want) : 'angenommen'), 'Gründe: ' . (implode(', ', $errors) ?: 'keine'));
}
foreach ($cases['invalid'] as $c) {
    $check(sp_clean_stats($c['stats'], $data) === null, "abgelehnt: {$c['name']}");
}
foreach ($cases['names']['valid'] as $n) {
    $check(sp_clean_name($n) === $n, "Name erlaubt: $n");
}
foreach ($cases['names']['invalid'] as $n) {
    $check(sp_clean_name($n) === null, "Name abgelehnt: $n");
}
$check(sp_clean_name('') === 'PLAYER', 'leerer Name wird PLAYER');

echo $failed ? "\n$failed Fehler\n" : "\nalle PHP-Prüfungen bestanden\n";
exit($failed ? 1 : 0);

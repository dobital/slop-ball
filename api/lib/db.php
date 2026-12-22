<?php
// Configuration, database (PDO, prepared statements only) and game data (from Starbugs).

function sp_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }
    $file = __DIR__ . '/../config.php';
    $config = file_exists($file) ? require $file : [];
    // without config.php (e.g. in the Docker test) from environment variables
    $env = function (string $name, $default) {
        $v = getenv($name);
        return $v === false ? $default : $v;
    };
    $config += [
        'dsn' => $env('SP_DSN', ''),
        'user' => $env('SP_DB_USER', ''),
        'password' => $env('SP_DB_PASS', ''),
        'salt' => $env('SP_SALT', 'slopball'),
        'min_time_factor' => (float) $env('SP_MIN_TIME_FACTOR', 0.9),
        'runs_per_hour' => (int) $env('SP_RUNS_PER_HOUR', 30),
        // only for automated tests with a sped-up game (?speed=3 → 3): measured time × factor
        'time_scale' => (float) $env('SP_TIME_SCALE', 1),
        // only for tests: rejection reasons in the response
        'debug' => (bool) $env('SP_DEBUG', false),
    ];
    return $config;
}

function sp_db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $c = sp_config();
    $pdo = new PDO($c['dsn'], $c['user'], $c['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    try {
        $pdo->query('SELECT 1 FROM sp_scores LIMIT 1');
    } catch (PDOException $e) {
        foreach (array_filter(array_map('trim', explode(';', (string) file_get_contents(__DIR__ . '/../schema.sql')))) as $sql) {
            if (strpos(preg_replace('/^--.*$/m', '', $sql), 'CREATE') !== false) {
                $pdo->exec($sql);
            }
        }
    }
    return $pdo;
}

function sp_gamedata(): array
{
    static $data = null;
    if ($data === null) {
        $data = json_decode((string) file_get_contents(__DIR__ . '/../gamedata.json'), true);
        if (!is_array($data)) {
            throw new RuntimeException('gamedata.json fehlt');
        }
    }
    return $data;
}

function sp_ip_hash(): string
{
    return hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . sp_config()['salt']);
}

// Leaderboard: the best $n entries with date (UTC, ISO)
function sp_top(PDO $db, int $n = 10): array
{
    return sp_entries($db->query('SELECT name, score, level, victory, created_at FROM sp_scores ORDER BY score DESC, id ASC LIMIT ' . (int) $n)->fetchAll());
}

// The best of the last 24 hours (created_at is in UTC)
function sp_top_day(PDO $db, int $n = 5): array
{
    return sp_entries($db->query('SELECT name, score, level, victory, created_at FROM sp_scores WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 24 HOUR ORDER BY score DESC, id ASC LIMIT ' . (int) $n)->fetchAll());
}

function sp_entries(array $rows): array
{
    return array_map(function ($r) {
        return [
            'name' => $r['name'],
            'score' => (int) $r['score'],
            'level' => (int) $r['level'],
            'victory' => (bool) $r['victory'],
            'date' => str_replace(' ', 'T', $r['created_at']) . 'Z',
        ];
    }, $rows);
}

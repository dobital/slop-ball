<?php
// JSON responses, input, helpers for all endpoints (from Starbugs).

function sp_json(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function sp_fail(string $error, int $status): void
{
    sp_json(['ok' => false, 'error' => $error], $status);
}

// Game rejected; the API only reveals the reason with 'debug' in the configuration (for tests)
function sp_reject(string $reason): void
{
    $out = ['ok' => false, 'error' => 'implausible'];
    if (!empty(sp_config()['debug'])) {
        $out['reasons'] = $reason;
    }
    sp_json($out, 422);
}

// Only POST with a small JSON body
function sp_post_json(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        sp_fail('method', 405);
    }
    $raw = file_get_contents('php://input', false, null, 0, 65536);
    $data = json_decode((string) $raw, true);
    if (!is_array($data)) {
        sp_fail('bad_request', 400);
    }
    return $data;
}

function sp_run_id($id): string
{
    if (!is_string($id) || !preg_match('/^[0-9a-f]{32}$/', $id)) {
        sp_fail('run', 400);
    }
    return $id;
}

// Never pass errors to the outside with details
set_exception_handler(function (Throwable $e) {
    error_log('Slop-Ball-API: ' . $e->getMessage());
    sp_fail('server', 500);
});

<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/ja/entry/lib.php';
try {
    $cfg = entry_config(dirname(__DIR__));
    $db = entry_db($cfg['storage_dir']);
    $send = in_array('--send', $argv, true);
    $failed = false;
    foreach ($db->query('SELECT * FROM entries WHERE notified=0 ORDER BY submitted') as $row) {
        if (!$send) {
            echo $row['receipt']." pending (use --send to retry)\n";
            continue;
        }
        $accepted = entry_notify($db, $row, $cfg);
        echo $row['receipt'].($accepted ? " accepted\n" : " failed\n");
        if (!$accepted) $failed = true;
    }
    exit($failed ? 1 : 0);
} catch (Throwable $e) { fwrite(STDERR, "Cannot process notifications. Check private configuration.\n"); exit(1); }

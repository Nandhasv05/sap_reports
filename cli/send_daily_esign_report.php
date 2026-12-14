<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 20/11/2026
 * DESCRIPTION : CLI — send Released PO Daily Report email (run at 23:00 IST)
 *
 * Usage (prefer Apache php.ini so pdo_odbc loads):
 *   php -c C:\MAMP\conf\php8.3.1\php.ini cli/send_daily_esign_report.php
 *   php -c C:\MAMP\conf\php8.3.1\php.ini cli/send_daily_esign_report.php --dry-run
 *
 * Or use: cli/schedule_daily_esign_report.bat (HTTP cron first, CLI fallback)
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "CLI only.\n");
    exit(1);
}

define('EVOLV_ROOT', dirname(__DIR__));
require EVOLV_ROOT . '/app/core/helpers.php';
$GLOBALS['app_base'] = '/sap_reports';

$drivers = PDO::getAvailableDrivers();
if (!in_array('odbc', $drivers, true) && !in_array('sqlsrv', $drivers, true)) {
    fwrite(STDERR, "ERROR: PDO ODBC/SQLSRV driver not loaded in this PHP CLI.\n");
    fwrite(STDERR, "Loaded drivers: " . (implode(', ', $drivers) ?: '(none)') . "\n");
    fwrite(STDERR, "Fix: run with Apache's php.ini, e.g.\n");
    fwrite(STDERR, "  C:\\MAMP\\bin\\php\\php8.3.1\\php.exe -c C:\\MAMP\\conf\\php8.3.1\\php.ini cli\\send_daily_esign_report.php --dry-run\n");
    fwrite(STDERR, "Or use HTTP cron (preferred):\n");
    fwrite(STDERR, "  curl \"https://apps.evolvclothing.com/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300\"\n");
    exit(4);
}

require_once base_path('app/services/PoDailyEsignReportService.php');

$dry = in_array('--dry-run', $argv, true);
$svc = new PoDailyEsignReportService();
$asOf = new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata'));

echo '[' . $asOf->format('Y-m-d H:i:s') . ' IST] Building Released PO Daily Report…' . PHP_EOL;
$envInfo = PoDailyEsignReportService::environmentInfo();
echo 'db=' . $envInfo['db_server'] . '/' . $envInfo['db_database'] . ' app_url=' . $envInfo['app_url']
    . ' EVOLV_ENV=' . ($envInfo['evolv_env'] !== '' ? $envInfo['evolv_env'] : '(unset)') . PHP_EOL;

if ($dry) {
    $report = $svc->buildReport($asOf);
    $recipients = $svc->resolveRecipients();
    $s = is_array($report['summary'] ?? null) ? $report['summary'] : [];
    require_once base_path('app/services/PoCostingValidation/DailyReportJsonLogger.php');
    $log = DailyReportJsonLogger::write('daily_report', [
        'phase' => 'dry_run',
        'request' => ['as_of' => $asOf->format('c'), 'dry_run' => true],
        'api' => [
            'list' => $report['api_list'] ?? null,
            'validate' => $report['api_validate'] ?? null,
        ],
        'report' => [
            'summary' => $s,
            'pending' => $report['pending'] ?? [],
            'live_url' => $report['live_url'] ?? null,
        ],
        'response' => [
            'success' => !empty($report['success']),
            'error' => $report['error'] ?? null,
            'recipients' => array_map(static fn($r) => (string) ($r['email'] ?? ''), $recipients),
        ],
    ]);
    echo 'success=' . (!empty($report['success']) ? '1' : '0') . PHP_EOL;
    echo 'total_pos=' . (int) ($s['total_pos'] ?? $s['total'] ?? 0) . PHP_EOL;
    echo 'valid=' . (int) ($s['valid'] ?? 0) . PHP_EOL;
    echo 'need_review=' . (int) ($s['need_review'] ?? 0) . PHP_EOL;
    echo 'mapping_required=' . (int) ($s['mapping_required'] ?? 0) . PHP_EOL;
    echo 'total_value=' . (string) ($s['total_value'] ?? 0) . PHP_EOL;
    echo 'attention_rows=' . count($report['pending'] ?? []) . PHP_EOL;
    echo 'source=' . (string) ($s['source_note'] ?? '') . PHP_EOL;
    echo 'recipients=' . count($recipients) . PHP_EOL;
    echo 'log_file=' . (string) ($log['path'] ?? ($log['error'] ?? '')) . PHP_EOL;
    foreach ($recipients as $r) {
        echo '  - ' . ($r['username'] ?? '') . ' <' . ($r['email'] ?? '') . '>' . PHP_EOL;
    }
    if (!empty($report['error'])) {
        echo 'error=' . $report['error'] . PHP_EOL;
        exit(2);
    }
    echo 'Dry run only — mail not sent.' . PHP_EOL;
    exit(0);
}

$result = $svc->runAndSend($asOf);
$s = is_array($result['summary'] ?? null) ? $result['summary'] : [];
echo 'success=' . (!empty($result['success']) ? '1' : '0') . PHP_EOL;
echo 'sent=' . (int) ($result['sent'] ?? 0) . PHP_EOL;
echo 'failed=' . (int) ($result['failed'] ?? 0) . PHP_EOL;
echo 'total_pos=' . (int) ($s['total_pos'] ?? $s['total'] ?? 0) . PHP_EOL;
echo 'valid=' . (int) ($s['valid'] ?? 0) . PHP_EOL;
echo 'need_review=' . (int) ($s['need_review'] ?? 0) . PHP_EOL;
echo 'mapping_required=' . (int) ($s['mapping_required'] ?? 0) . PHP_EOL;
echo 'total_value=' . (string) ($s['total_value'] ?? 0) . PHP_EOL;
echo 'source=' . (string) ($s['source_note'] ?? '') . PHP_EOL;
foreach ($result['recipients'] ?? [] as $email) {
    echo '  to: ' . $email . PHP_EOL;
}
if (!empty($result['errors'])) {
    foreach ($result['errors'] as $err) {
        echo 'error: ' . $err . PHP_EOL;
    }
}
if (!empty($result['error'])) {
    echo 'error=' . $result['error'] . PHP_EOL;
}

exit(!empty($result['success']) ? 0 : 3);

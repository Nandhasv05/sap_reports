<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 03/12/2026
 * DESCRIPTION : CLI — send Mapping Required brand mails (same 23:00 IST schedule as Daily Report)
 *
 * Usage (prefer Apache php.ini so pdo_odbc loads):
 *   php -c C:\MAMP\conf\php8.3.1\php.ini cli/send_mapping_required_report.php
 *   php -c C:\MAMP\conf\php8.3.1\php.ini cli/send_mapping_required_report.php --dry-run
 *   php -c C:\MAMP\conf\php8.3.1\php.ini cli/send_mapping_required_report.php --brand=G-ST
 *
 * Or HTTP (preferred):
 *   curl ".../cron_mapping_required_check.php?key=evolv-daily-esign-2300"
 *   (also chained from cron_daily_esign_report.php at 23:00 IST)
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
    fwrite(STDERR, "Use HTTP cron (preferred):\n");
    fwrite(STDERR, "  curl \"https://apps.evolvclothing.com/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300\"\n");
    exit(4);
}

require_once base_path('app/services/PoMappingRequiredReportService.php');

$dry = in_array('--dry-run', $argv, true);
$brand = null;
foreach ($argv as $arg) {
    if (str_starts_with((string) $arg, '--brand=')) {
        $brand = trim(substr((string) $arg, 8));
        break;
    }
}

$asOf = new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata'));
echo '[' . $asOf->format('Y-m-d H:i:s') . ' IST] Mapping Required report…' . PHP_EOL;

$svc = new PoMappingRequiredReportService();
$result = $svc->runAndSend($brand !== '' ? $brand : null, $dry);

echo 'success=' . (!empty($result['success']) ? '1' : '0') . PHP_EOL;
echo 'dry_run=' . (!empty($result['dry_run']) ? '1' : '0') . PHP_EOL;
echo 'po_count=' . (int) ($result['po_count'] ?? 0) . PHP_EOL;
echo 'sent=' . (int) ($result['sent'] ?? 0) . PHP_EOL;
echo 'failed=' . (int) ($result['failed'] ?? 0) . PHP_EOL;
echo 'skipped=' . (int) ($result['skipped'] ?? 0) . PHP_EOL;
echo 'log_file=' . (string) ($result['log_file'] ?? '') . PHP_EOL;
if (!empty($result['message'])) {
    echo 'message=' . $result['message'] . PHP_EOL;
}
if (!empty($result['error'])) {
    echo 'error=' . $result['error'] . PHP_EOL;
}
foreach (($result['recipients'] ?? []) as $email) {
    echo '  to: ' . $email . PHP_EOL;
}
if (!empty($result['brands']) && is_array($result['brands'])) {
    foreach ($result['brands'] as $code => $info) {
        $n = is_array($info) ? (int) ($info['po_count'] ?? 0) : 0;
        echo '  brand ' . $code . ': ' . $n . ' PO(s)' . PHP_EOL;
    }
}

if ($dry) {
    echo 'Dry run only — mail not sent.' . PHP_EOL;
}

exit(!empty($result['success']) ? 0 : 2);

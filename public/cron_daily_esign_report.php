<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 20/11/2026
 * DESCRIPTION : Token-gated cron endpoint for Daily PO E-Signature report (no portal login)
 *               Also runs Mapping Required brand mail (same 23:00 IST schedule).
 *
 * Localhost CHECK (no mail) — open in browser:
 *   http://localhost/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300&dry=1
 *   http://localhost/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300&dry=1&skip_mapping=1
 *   http://localhost/sap_reports/public/cron_daily_esign_report.php?key=evolv-daily-esign-2300&dry=1
 *
 * Mapping Required only (no mail):
 *   http://localhost/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300&dry=1
 *   http://localhost/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300&mode=check
 *
 * Send mail (real trigger — 23:00 IST):
 *   http://localhost/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300
 */
declare(strict_types=1);

header('Cache-Control: no-store, no-cache, must-revalidate');
header('Content-Type: application/json; charset=utf-8');

if (!defined('EVOLV_ROOT')) {
    define('EVOLV_ROOT', dirname(__DIR__));
}

require EVOLV_ROOT . '/app/core/helpers.php';
evolv_boot_app_base();

$cfg = config('app')['daily_esign_report'] ?? [];
if (empty($cfg['enabled'])) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Disabled', 'data' => []]);
    exit;
}

$expected = trim((string) ($cfg['cron_key'] ?? ''));
$given = trim((string) ($_GET['key'] ?? $_POST['key'] ?? ''));
if ($expected === '' || !hash_equals($expected, $given)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Forbidden', 'data' => []]);
    exit;
}

$dry = in_array(strtolower(trim((string) ($_GET['dry'] ?? $_POST['dry'] ?? $_GET['dry_run'] ?? ''))), ['1', 'true', 'yes'], true)
    || in_array(strtolower(trim((string) ($_GET['mode'] ?? ''))), ['dry', 'dry-run', 'dryrun', 'check'], true);

$includeMapping = array_key_exists('include_mapping_required', $cfg)
    ? !empty($cfg['include_mapping_required'])
    : true;
$skipMapping = !$includeMapping
    || in_array(strtolower(trim((string) ($_GET['skip_mapping'] ?? $_POST['skip_mapping'] ?? ''))), ['1', 'true', 'yes'], true);

require_once base_path('app/services/PoDailyEsignReportService.php');
require_once base_path('app/services/PoCostingValidation/DailyReportJsonLogger.php');

$daily = null;
$mapping = null;
$okDaily = false;
$okMapping = true;
$asOf = new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata'));

try {
    $svc = new PoDailyEsignReportService();
    if ($dry) {
        $report = $svc->buildReport($asOf);
        $recipients = $svc->resolveRecipients();
        $s = is_array($report['summary'] ?? null) ? $report['summary'] : [];
        $log = DailyReportJsonLogger::write('daily_report', [
            'phase' => 'dry_run',
            'request' => ['as_of' => $asOf->format('c'), 'dry_run' => true, 'via' => 'http_cron'],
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
        $daily = [
            'success' => !empty($report['success']),
            'sent' => 0,
            'failed' => 0,
            'dry_run' => true,
            'summary' => $s,
            'pending_count' => count($report['pending'] ?? []),
            'recipients' => array_map(static fn($r) => (string) ($r['email'] ?? ''), $recipients),
            'error' => $report['error'] ?? null,
            'log_file' => $log['path'] ?? null,
        ];
        $okDaily = !empty($daily['success']);
    } else {
        $daily = $svc->runAndSend($asOf);
        $okDaily = !empty($daily['success']);
    }
} catch (Throwable $e) {
    $daily = [
        'success' => false,
        'error' => $e->getMessage(),
        'sent' => 0,
        'dry_run' => $dry,
    ];
    $okDaily = false;
}

if (!$skipMapping) {
    try {
        require_once base_path('app/services/PoMappingRequiredReportService.php');
        $mapping = (new PoMappingRequiredReportService())->runAndSend(null, $dry);
        $okMapping = !empty($mapping['success']);
    } catch (Throwable $e) {
        $mapping = [
            'success' => false,
            'error' => $e->getMessage(),
            'sent' => 0,
            'dry_run' => $dry,
        ];
        $okMapping = false;
    }
}

$ok = $okDaily && $okMapping;
http_response_code($ok ? 200 : 422);
$dailyMsg = $okDaily
    ? ($dry
        ? ('Daily Report CHECK (no mail) | total=' . (int) ($daily['summary']['total_pos'] ?? $daily['summary']['total'] ?? 0)
            . ' valid=' . (int) ($daily['summary']['valid'] ?? 0)
            . ' review=' . (int) ($daily['summary']['need_review'] ?? 0)
            . ' mapping=' . (int) ($daily['summary']['mapping_required'] ?? 0))
        : ('Released PO Daily Report sent to ' . (int) ($daily['sent'] ?? 0) . ' recipient(s)'
            . ' | total=' . (int) ($daily['summary']['total_pos'] ?? $daily['summary']['total'] ?? 0)
            . ' valid=' . (int) ($daily['summary']['valid'] ?? 0)
            . ' review=' . (int) ($daily['summary']['need_review'] ?? 0)
            . ' mapping=' . (int) ($daily['summary']['mapping_required'] ?? 0)))
    : ('Daily report failed: ' . (string) ($daily['error'] ?? 'Send failed'));
$mappingMsg = $skipMapping
    ? ''
    : (' | ' . ($okMapping
        ? ($dry
            ? ('Mapping Required CHECK ' . (int) ($mapping['po_count'] ?? 0) . ' PO(s) (no mail)')
            : ('Mapping Required mailed for ' . (int) ($mapping['po_count'] ?? 0) . ' PO(s) -> '
                . (int) ($mapping['sent'] ?? 0) . ' brand mail(s)'))
        : ('Mapping Required failed: ' . (string) ($mapping['error'] ?? ($mapping['message'] ?? 'Send failed')))));

echo json_encode([
    'success' => $ok,
    'dry_run' => $dry,
    'message' => trim($dailyMsg . $mappingMsg),
    'data' => [
        'schedule' => '23:00 IST (daily)',
        'daily_esign' => $daily,
        'mapping_required' => $skipMapping ? ['skipped' => true] : $mapping,
        'json_logs' => [
            'daily_report' => $daily['log_file'] ?? null,
            'mapping_required' => is_array($mapping) ? ($mapping['log_file'] ?? null) : null,
            'folder' => 'storage/logs/daily_reports/' . $asOf->format('Y-m-d'),
        ],
        'usage' => [
            'check_no_mail' => 'cron_daily_esign_report.php?key=' . $expected . '&dry=1',
            'check_daily_only' => 'cron_daily_esign_report.php?key=' . $expected . '&dry=1&skip_mapping=1',
            'send_mail' => 'cron_daily_esign_report.php?key=' . $expected,
            'mapping_check' => 'cron_mapping_required_check.php?key=' . $expected . '&dry=1',
        ],
    ],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);

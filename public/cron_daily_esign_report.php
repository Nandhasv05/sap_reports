<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 20/11/2026
 * DESCRIPTION : Token-gated cron endpoint for Daily PO E-Signature report (no portal login)
 *               Also runs Mapping Required brand mail (same 23:00 IST schedule).
 *
 * Schedule at 23:00 IST:
 *   curl "https://apps.evolvclothing.com/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300"
 *   OR: php ../cli/send_daily_esign_report.php
 *
 * Mapping Required only:
 *   curl ".../cron_mapping_required_check.php?key=evolv-daily-esign-2300"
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

$includeMapping = array_key_exists('include_mapping_required', $cfg)
    ? !empty($cfg['include_mapping_required'])
    : true;
$skipMapping = !$includeMapping
    || in_array(strtolower(trim((string) ($_GET['skip_mapping'] ?? $_POST['skip_mapping'] ?? ''))), ['1', 'true', 'yes'], true);

require_once base_path('app/services/PoDailyEsignReportService.php');

$daily = null;
$mapping = null;
$okDaily = false;
$okMapping = true;

try {
    $daily = (new PoDailyEsignReportService())->runAndSend();
    $okDaily = !empty($daily['success']);
} catch (Throwable $e) {
    $daily = [
        'success' => false,
        'error' => $e->getMessage(),
        'sent' => 0,
    ];
    $okDaily = false;
}

if (!$skipMapping) {
    try {
        require_once base_path('app/services/PoMappingRequiredReportService.php');
        $mapping = (new PoMappingRequiredReportService())->runAndSend(null, false);
        $okMapping = !empty($mapping['success']);
    } catch (Throwable $e) {
        $mapping = [
            'success' => false,
            'error' => $e->getMessage(),
            'sent' => 0,
        ];
        $okMapping = false;
    }
}

$ok = $okDaily && $okMapping;
http_response_code($ok ? 200 : 422);
echo json_encode([
    'success' => $ok,
    'message' => trim(
        ($okDaily
            ? ('Released PO Daily Report sent to ' . (int) ($daily['sent'] ?? 0) . ' recipient(s)'
                . ' | total=' . (int) ($daily['summary']['total_pos'] ?? $daily['summary']['total'] ?? 0)
                . ' valid=' . (int) ($daily['summary']['valid'] ?? 0)
                . ' review=' . (int) ($daily['summary']['need_review'] ?? 0)
                . ' mapping=' . (int) ($daily['summary']['mapping_required'] ?? 0))
            : ('Daily report failed: ' . (string) ($daily['error'] ?? 'Send failed')))
        . (!$skipMapping
            ? (' | ' . ($okMapping
                ? ('Mapping Required mailed for ' . (int) ($mapping['po_count'] ?? 0) . ' PO(s) -> '
                    . (int) ($mapping['sent'] ?? 0) . ' brand mail(s)')
                : ('Mapping Required failed: ' . (string) ($mapping['error'] ?? ($mapping['message'] ?? 'Send failed')))))
            : '')
    ),
    'data' => [
        'schedule' => '23:00 IST (daily)',
        'daily_esign' => $daily,
        'mapping_required' => $skipMapping ? ['skipped' => true] : $mapping,
    ],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

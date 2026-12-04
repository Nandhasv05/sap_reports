<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 03/12/2026
 * DESCRIPTION : Token-gated Mapping Required mail trigger (brand-wise)
 *
 * Check config only:
 *   http://localhost:8888/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300&mode=check
 *   http://localhost:8888/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300&mode=check&brand=G-ST
 *
 * Dry-run (find Mapping Required POs, do NOT send):
 *   http://localhost:8888/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300&brand=G-ST&dry=1
 *
 * Send mail (default — like daily e-sign cron):
 *   http://localhost:8888/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300&brand=G-ST
 *   http://localhost:8888/sap_reports/cron_mapping_required_check.php?key=evolv-daily-esign-2300
 *
 * Auto schedule: also chained from cron_daily_esign_report.php at 23:00 IST
 * (Windows Task: cli/schedule_daily_esign_report.bat).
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
$expected = trim((string) ($cfg['cron_key'] ?? ''));
$given = trim((string) ($_GET['key'] ?? $_POST['key'] ?? ''));
if ($expected === '' || !hash_equals($expected, $given)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Forbidden', 'data' => []], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$mode = strtolower(trim((string) ($_GET['mode'] ?? $_POST['mode'] ?? 'send')));
$dry = in_array(strtolower(trim((string) ($_GET['dry'] ?? $_POST['dry'] ?? ''))), ['1', 'true', 'yes'], true)
    || $mode === 'dry' || $mode === 'dry-run' || $mode === 'dryrun';
$brand = trim((string) ($_GET['brand'] ?? $_POST['brand'] ?? ''));

// mode=check → only show Workflow Mapping Required Assignment (no SAP / no mail)
if ($mode === 'check' || $mode === 'config') {
    require_once base_path('app/services/PoWorkflowAssignmentService.php');
    try {
        $svc = new PoWorkflowAssignmentService();
        $map = $svc->listMappingRequiredByBrand();
        if (empty($map['success'])) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'error' => (string) ($map['error'] ?? 'Could not load Mapping Required config'),
                'data' => [],
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        $byBrand = is_array($map['by_brand'] ?? null) ? $map['by_brand'] : [];
        $brandFilter = strtoupper(preg_replace('/\s+/', '', $brand) ?? $brand);
        $brandsOut = [];
        foreach ($byBrand as $code => $rows) {
            $code = strtoupper(trim((string) $code));
            if ($brandFilter !== '' && $code !== $brandFilter) {
                continue;
            }
            $recipients = [];
            foreach ((array) $rows as $r) {
                if (!is_array($r)) {
                    continue;
                }
                $recipients[] = [
                    'username' => $r['username'] ?? null,
                    'email' => $r['email'] ?? null,
                    'user_id' => $r['user_id'] ?? null,
                    'is_external' => !empty($r['is_external']),
                    'status' => $r['status'] ?? 'Configured',
                ];
            }
            $brandsOut[$code] = [
                'brand' => $code,
                'recipient_count' => count($recipients),
                'recipients' => $recipients,
                'would_notify' => array_values(array_filter(array_map(
                    static fn(array $x): ?string => trim((string) ($x['email'] ?? '')) ?: null,
                    $recipients
                ))),
            ];
        }

        echo json_encode([
            'success' => true,
            'message' => $brandFilter !== ''
                ? ('Mapping Required recipients for brand ' . $brandFilter)
                : ('Mapping Required config: ' . count($brandsOut) . ' brand(s)'),
            'data' => [
                'check' => 'mapping_required_by_brand',
                'brand_filter' => $brandFilter !== '' ? $brandFilter : null,
                'brand_count' => count($brandsOut),
                'recipient_count' => (int) array_sum(array_map(
                    static fn(array $b): int => (int) ($b['recipient_count'] ?? 0),
                    $brandsOut
                )),
                'brands' => $brandsOut,
                'usage' => [
                    'check' => 'cron_mapping_required_check.php?key=' . $expected . '&mode=check&brand=G-ST',
                    'dry_run' => 'cron_mapping_required_check.php?key=' . $expected . '&brand=G-ST&dry=1',
                    'send' => 'cron_mapping_required_check.php?key=' . $expected . '&brand=G-ST',
                ],
            ],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'error' => $e->getMessage(),
            'data' => [],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    exit;
}

require_once base_path('app/services/PoMappingRequiredReportService.php');

try {
    $svc = new PoMappingRequiredReportService();
    $result = $svc->runAndSend($brand !== '' ? $brand : null, $dry);
    $ok = !empty($result['success']);
    http_response_code($ok ? 200 : 422);
    echo json_encode([
        'success' => $ok,
        'message' => (string) ($result['message'] ?? ($ok
            ? ($dry ? 'Dry run complete' : 'Mapping Required mail sent')
            : ($result['error'] ?? 'Failed'))),
        'data' => $result,
        'usage' => [
            'check' => 'cron_mapping_required_check.php?key=' . $expected . '&mode=check&brand=G-ST',
            'dry_run' => 'cron_mapping_required_check.php?key=' . $expected . '&brand=G-ST&dry=1',
            'send' => 'cron_mapping_required_check.php?key=' . $expected . '&brand=G-ST',
        ],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage(),
        'data' => [],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

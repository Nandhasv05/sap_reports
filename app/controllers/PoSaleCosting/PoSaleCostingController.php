<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 24/11/2026
 * DESCRIPTION : PO Sale Costing Validation — standalone list → detail page
 */
declare(strict_types=1);

sap_reports_require_controller('ReportsController');

class PoSaleCostingController extends ReportsController
{
    /** Released PO / Classic View / PO Costing — shared list / validate-bulk APIs. */
    private function canUseCostingListApis(): bool
    {
        if (!function_exists('sap_reports_user_can_access')) {
            return true;
        }
        return sap_reports_user_can_access('posalecosting')
            || sap_reports_user_can_access('existing-view')
            || sap_reports_user_can_access('po-costing');
    }

    public function page(): void
    {
        if (function_exists('sap_reports_user_can_access')
            && !sap_reports_user_can_access('posalecosting')) {
            $_SESSION['flash_error'] = 'Access restricted: You do not have permission to view PO Sale Costing.';
            $this->redirect(url('/'));
            return;
        }

        require_once base_path('app/services/SapPurchaseOrderService.php');
        $canPassPo = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'approve') || sap_reports_user_can('po-costing', 'approve'))
            : true;
        $canValidate = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'validate') || sap_reports_user_can('po-costing', 'validate'))
            : true;
        $canSapRevert = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'sap_revert') || sap_reports_user_can('po-costing', 'sap_revert'))
            : false;
        $canPortalRevert = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'portal_revert') || sap_reports_user_can('po-costing', 'portal_revert'))
            : false;
        $canEsign = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'esign') || sap_reports_user_can('po-costing', 'esign'))
            : true;

        $this->view('poSaleCosting/po_sale_costing', [
            'pageTitle'     => 'Released PO',
            'appShell'      => true,
            'layoutWide'    => true,
            'brands'        => SapPurchaseOrderService::brands(),
            'home'          => sap_reports_evol_url('portal_dashboard.php'),
            'catalogHome'   => url('/'),
            'logoUrl'       => sap_reports_logo_url(),
            'validateUrl'       => url('purchase-order/validate'),
            'validateBulkUrl'   => url('posalecosting/validate-bulk'),
            'passUrl'           => url('purchase-order/pass'),
            'manualMapUrl'      => url('purchase-order/manual-map'),
            'chargesUrl'        => url('purchase-order/charges'),
            'portalRevertUrl'   => url('purchase-order/portal-revert'),
            'pdfUrl'            => url('purchase-order/pdf'),
            'poCostingUrl'      => url('po-costing'),
            'purchaseOrderUrl'  => url('purchase-order'),
            'listDataUrl'       => url('posalecosting/data'),
            'existingViewUrl'   => url('existing-view'),
            'canPassPo'         => $canPassPo,
            'canValidate'       => $canValidate,
            'canSapRevert'      => $canSapRevert,
            'canPortalRevert'   => $canPortalRevert,
            'canEsign'          => $canEsign,
            'extraHead'     => '<link rel="stylesheet" href="' . e(asset('css/po-sale-costing.css')) . '">',
            'extraScripts'  => '',
        ]);
    }

    /**
     * GET existing-view — Classic View list.
     */
    public function existingViewList(): void
    {
        if (function_exists('sap_reports_user_can_access')
            && !sap_reports_user_can_access('existing-view')) {
            $_SESSION['flash_error'] = 'Access restricted: You do not have permission to view Classic View.';
            $this->redirect(url('/'));
            return;
        }

        if (function_exists('sap_reports_require_controller')) {
            sap_reports_require_controller('UserAccessControlController');
            if (class_exists('UserAccessControlController')) {
                UserAccessControlController::ensureAccessBitColumns();
            }
        }

        require_once base_path('app/services/SapPurchaseOrderService.php');

        $this->view('poSaleCosting/existing_view_list', [
            'pageTitle'        => 'Classic View',
            'appShell'         => true,
            'layoutWide'       => true,
            'loaderVisible'    => false,
            'brands'           => SapPurchaseOrderService::brands(),
            'home'             => sap_reports_evol_url('portal_dashboard.php'),
            'catalogHome'      => url('/'),
            'logoUrl'          => sap_reports_logo_url(),
            'listDataUrl'      => url('posalecosting/data'),
            'validateBulkUrl'  => url('posalecosting/validate-bulk'),
            'pdfUrl'           => url('purchase-order/pdf'),
            'poCostingUrl'     => url('po-costing'),
            'poSaleCostingUrl' => url('posalecosting'),
            'existingViewUrl'  => url('existing-view'),
            'exitingViewUrl'   => url('existing-view/exiting'),
            'activePanel'      => 'classic',
            'extraHead'        => '<link rel="stylesheet" href="' . e(asset('css/po-sale-costing.css')) . '">'
                . '<link rel="stylesheet" href="' . e(asset('css/existing-view-list.css')) . '">',
            'extraScripts'     => '',
        ]);
    }

    /**
     * GET existing-view/exiting?po= — full-screen Exiting view for one PO (Classic View).
     */
    public function existingViewExiting(): void
    {
        if (function_exists('sap_reports_user_can_access')
            && !sap_reports_user_can_access('existing-view')) {
            $_SESSION['flash_error'] = 'Access restricted: You do not have permission to view Classic View.';
            $this->redirect(url('/'));
            return;
        }

        if (function_exists('sap_reports_require_controller')) {
            sap_reports_require_controller('UserAccessControlController');
            if (class_exists('UserAccessControlController')) {
                UserAccessControlController::ensureAccessBitColumns();
            }
        }

        $po = preg_replace('/\D/', '', (string) ($_GET['po'] ?? '')) ?? '';
        if ($po === '') {
            $this->redirect(url('existing-view'));
            return;
        }

        $matRaw = strtolower((string) ($_GET['mat_cat'] ?? 'all'));
        $matCat = in_array($matRaw, ['fabric', 'trims'], true) ? $matRaw : 'all';

        $canPassPo = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'approve') || sap_reports_user_can('po-costing', 'approve'))
            : true;
        $canPortalRevert = function_exists('sap_reports_user_can')
            ? (sap_reports_user_can('posalecosting', 'portal_revert') || sap_reports_user_can('po-costing', 'portal_revert'))
            : false;

        $this->view('poSaleCosting/existing_view_exiting', [
            'pageTitle'         => 'Exiting View',
            'appShell'          => true,
            'layoutWide'        => true,
            'loaderVisible'     => false,
            'loaderAutoHide'    => true,
            'home'              => sap_reports_evol_url('portal_dashboard.php'),
            'catalogHome'       => url('/'),
            'logoUrl'           => sap_reports_logo_url(),
            'validateUrl'       => url('purchase-order/validate'),
            'zcostUrl'          => url('zcost'),
            'pdfUrl'            => url('purchase-order/pdf'),
            'passUrl'           => url('purchase-order/pass'),
            'portalRevertUrl'   => url('purchase-order/portal-revert'),
            'purchaseOrderUrl'  => url('purchase-order'),
            'validationLogUrl'  => url('purchase-order/validation-log'),
            'usersUrl'          => url('purchase-order/users'),
            'sendMailUrl'       => url('purchase-order/send-mail'),
            'poCostingUrl'      => url('po-costing'),
            'poSaleCostingUrl'  => url('posalecosting'),
            'existingViewUrl'   => url('existing-view'),
            'exitingViewUrl'    => url('existing-view/exiting'),
            'canPassPo'         => $canPassPo,
            'canPortalRevert'   => $canPortalRevert,
            'startPo'           => $po,
            'startMat'          => $matCat,
            'activePanel'       => 'classic',
            'extraHead'         => '<link rel="stylesheet" href="' . e(asset('css/po-sale-costing.css')) . '">'
                . '<link rel="stylesheet" href="' . e(asset('css/existing-view-exiting.css')) . '">',
            'extraScripts'      => '',
        ]);
    }

    /*
     * GET posalecosting/data — NotApproved / released costing PO list
     */
    public function reportData(): void
    {
        if (!$this->canUseCostingListApis()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Access restricted.',
                'error'   => 'Access restricted.',
                'data'    => [],
            ], 403);
            return;
        }

        require_once base_path('app/services/PoCostValidationService.php');
        $listFilters = $_GET;
        $listFilters['range'] = 'all';
        $listFilters['from'] = '';
        $listFilters['to'] = '';
        if (!isset($listFilters['approved_status']) || trim((string) $listFilters['approved_status']) === '') {
            $listFilters['approved_status'] = 'NotApproved';
        }
        $listFilters['mat_cat'] = strtolower(trim((string) ($listFilters['mat_cat'] ?? $listFilters['category'] ?? 'all')));
        $listFilters['page'] = max(1, (int) ($listFilters['page'] ?? 1));
        $listFilters['page_size'] = min(100, max(10, (int) ($listFilters['page_size'] ?? $listFilters['per_page'] ?? 20)));

        try {
            $payload = (new PoCostValidationService())->listNotApprovedPurchaseOrders($listFilters);
            if (($payload['error'] ?? null) !== null) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Unable to fetch SAP data: ' . $payload['error'],
                    'error'   => $payload['error'],
                    'data'    => [],
                ], 502);
                return;
            }
            if (is_file(base_path('app/services/PoValidationStatusService.php'))) {
                require_once base_path('app/services/PoValidationStatusService.php');
                $payload = (new PoValidationStatusService())->enrichListPayload($payload);
            }
            $payload['released_only'] = true;
            $this->jsonResponse([
                'success' => true,
                'message' => empty($payload['records'])
                    ? 'No released purchase orders match the selected criteria.'
                    : 'PO Sale Costing list data',
                'data'    => $payload,
            ]);
        } catch (Throwable $e) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Unable to load purchase orders. Please try again.',
                'error'   => $e->getMessage(),
                'data'    => [],
            ], 500);
        }
    }

    /*
     * POST/GET posalecosting/validate-bulk — validate many POs in one HTTP call
     * Body/query: pos[] / pos=4000...,4000...&mat_cat=all&mode=validated
     */
    public function validateBulk(): void
    {
        if (!$this->canUseCostingListApis()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Access restricted.',
                'error'   => 'Access restricted.',
                'data'    => ['results' => []],
            ], 403);
            return;
        }

        if (!is_file(base_path('app/services/PoCostValidationService.php'))) {
            $message = 'PO costing validation is not deployed on this server.';
            $this->jsonResponse([
                'success' => false,
                'message' => $message,
                'error'   => $message,
                'data'    => ['results' => []],
            ], 503);
            return;
        }

        require_once base_path('app/services/PoCostValidationService.php');

        $rawPos = $_POST['pos'] ?? $_GET['pos'] ?? null;
        if ($rawPos === null) {
            $jsonBody = json_decode((string) file_get_contents('php://input'), true);
            if (is_array($jsonBody)) {
                $rawPos = $jsonBody['pos'] ?? $jsonBody['purchase_orders'] ?? null;
                if (isset($jsonBody['mat_cat']) && !isset($_GET['mat_cat']) && !isset($_POST['mat_cat'])) {
                    $_GET['mat_cat'] = $jsonBody['mat_cat'];
                }
                if (isset($jsonBody['mode']) && !isset($_GET['mode']) && !isset($_POST['mode'])) {
                    $_GET['mode'] = $jsonBody['mode'];
                }
            }
        }

        $pos = [];
        if (is_array($rawPos)) {
            foreach ($rawPos as $p) {
                $d = preg_replace('/\D/', '', (string) $p) ?? '';
                if ($d !== '' && preg_match('/^\d{1,10}$/', $d)) {
                    $pos[$d] = $d;
                }
            }
        } else {
            foreach (preg_split('/[,\s]+/', (string) $rawPos) ?: [] as $p) {
                $d = preg_replace('/\D/', '', (string) $p) ?? '';
                if ($d !== '' && preg_match('/^\d{1,10}$/', $d)) {
                    $pos[$d] = $d;
                }
            }
        }
        $pos = array_values($pos);
        if ($pos === []) {
            $message = 'Provide at least one purchase order (pos).';
            $this->jsonResponse([
                'success' => false,
                'message' => $message,
                'error'   => $message,
                'data'    => ['results' => []],
            ], 422);
            return;
        }

        // Cap batch size (client chunks larger lists; parallel SAP via validateMany).
        $pos = array_slice($pos, 0, 60);
        $category = strtolower(trim((string) ($_GET['mat_cat'] ?? $_POST['mat_cat'] ?? 'all')));
        if (!in_array($category, ['all', 'fabric', 'trims'], true)) {
            $category = 'all';
        }
        $mode = strtolower(trim((string) ($_GET['mode'] ?? $_POST['mode'] ?? 'validated')));
        if (!in_array($mode, ['validated', 'non_validated'], true)) {
            $mode = 'validated';
        }

        @set_time_limit(max(120, count($pos) * 30));
        @ini_set('max_execution_time', (string) max(120, count($pos) * 30));

        $svc = new PoCostValidationService();
        $mapSvc = null;
        if (is_file(base_path('app/services/PoManualCostingMapService.php'))) {
            require_once base_path('app/services/PoManualCostingMapService.php');
            $mapSvc = new PoManualCostingMapService();
        }

        // Parallel SAP OData fetches (curl_multi), light mode skips charges/PDF hub.
        $payloads = $svc->validateMany($pos, $category, $mode, true);

        $results = [];
        $ok = 0;
        $fail = 0;
        foreach ($pos as $po) {
            $payload = $payloads[$po] ?? $payloads[ltrim($po, '0')] ?? null;
            if (!is_array($payload)) {
                $fail++;
                $results[$po] = [
                    'success' => false,
                    'message' => 'No validation payload',
                    'error'   => 'No validation payload',
                    'data'    => [
                        'purchase_order' => $po,
                        'records'        => [],
                        'success'        => false,
                        'error'          => 'No validation payload',
                    ],
                ];
                continue;
            }
            try {
                if (!empty($payload['records']) && is_array($payload['records']) && $mapSvc) {
                    $costLines = [];
                    if (!empty($payload['all_cost_lines']) && is_array($payload['all_cost_lines'])) {
                        $costLines = $payload['all_cost_lines'];
                    } elseif (!empty($payload['cost_lines']) && is_array($payload['cost_lines'])) {
                        $costLines = $payload['cost_lines'];
                    }
                    $payload['records'] = $mapSvc->applyToRecords($po, $payload['records'], $costLines);
                    $payload['manual_mappings'] = $mapSvc->listForPo($po);
                } else {
                    $payload['manual_mappings'] = $payload['manual_mappings'] ?? [];
                }
                $payload['purchase_order'] = $po;
                $success = !empty($payload['success']);
                if ($success) {
                    $ok++;
                } else {
                    $fail++;
                }
                $results[$po] = [
                    'success' => $success,
                    'message' => $payload['error'] ?? ($success ? 'Validation complete' : 'Validation failed'),
                    'data'    => $payload,
                ];
            } catch (Throwable $e) {
                $fail++;
                $results[$po] = [
                    'success' => false,
                    'message' => $e->getMessage(),
                    'error'   => $e->getMessage(),
                    'data'    => [
                        'purchase_order' => $po,
                        'records'        => [],
                        'success'        => false,
                        'error'          => $e->getMessage(),
                    ],
                ];
            }
        }

        $this->jsonResponse([
            'success' => $ok > 0 || $fail === 0,
            'message' => $fail > 0
                ? "Validated {$ok} PO(s) · {$fail} failed"
                : "Validated {$ok} PO(s)",
            'data'    => [
                'results'  => $results,
                'ok'       => $ok,
                'fail'     => $fail,
                'mat_cat'  => $category,
                'mode'     => $mode,
            ],
        ]);
    }

    /*
     * Classic View mapping APIs (aliases — same handlers as purchase-order/manual-map*)
     */
    public function existingViewManualMapSave(): void
    {
        $this->purchaseOrderManualMapSave();
    }

    public function existingViewManualMapDelete(): void
    {
        $this->purchaseOrderManualMapDelete();
    }

    public function existingViewManualMapLog(): void
    {
        $this->purchaseOrderManualMapLog();
    }
}
?>

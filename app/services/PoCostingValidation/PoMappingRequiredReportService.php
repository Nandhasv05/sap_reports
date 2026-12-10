<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 03/12/2026
 * DESCRIPTION : Brand-wise Mapping Required mail — Released POs that need costing mapping,
 *               emailed only to Workflow → Mapping Required Assignment recipients for that brand
 */
require_once base_path('app/core/Database.php');

class PoMappingRequiredReportService
{
    private const TZ = 'Asia/Kolkata';

    /**
     * Find Mapping Required Released POs and email brand recipients.
     *
     * @return array{
     *   success:bool,sent:int,failed:int,skipped:int,errors:list<string>,
     *   brand_filter:?string,po_count:int,brands:array,recipients:list<string>,error:?string,dry_run:bool
     * }
     */
    public function runAndSend(?string $brandFilter = null, bool $dryRun = false): array
    {
        $asOf = new DateTimeImmutable('now', new DateTimeZone(self::TZ));
        $built = $this->buildReport($brandFilter);
        if (empty($built['success'])) {
            $fail = [
                'success' => false,
                'sent' => 0,
                'failed' => 0,
                'skipped' => 0,
                'errors' => [(string) ($built['error'] ?? 'Build failed')],
                'brand_filter' => $built['brand_filter'] ?? $brandFilter,
                'po_count' => 0,
                'brands' => [],
                'recipients' => [],
                'error' => (string) ($built['error'] ?? 'Build failed'),
                'dry_run' => $dryRun,
                'log_file' => null,
            ];
            $log = $this->writeDailyJsonLog('mapping_required', [
                'phase' => 'build_failed',
                'request' => ['brand_filter' => $brandFilter, 'dry_run' => $dryRun, 'as_of' => $asOf->format('c')],
                'api' => [
                    'list' => $built['api_list'] ?? null,
                    'validate' => $built['api_validate'] ?? null,
                ],
                'response' => $fail,
                'built' => $built,
            ]);
            $fail['log_file'] = $log['path'] ?? null;
            return $fail;
        }

        $byBrand = is_array($built['by_brand'] ?? null) ? $built['by_brand'] : [];
        if ($byBrand === []) {
            $empty = [
                'success' => true,
                'sent' => 0,
                'failed' => 0,
                'skipped' => 0,
                'errors' => [],
                'brand_filter' => $built['brand_filter'] ?? $brandFilter,
                'po_count' => 0,
                'brands' => [],
                'recipients' => [],
                'error' => null,
                'message' => 'No Mapping Required Released POs for configured brand(s)',
                'dry_run' => $dryRun,
                'live_url' => $built['live_url'] ?? $this->liveReportUrl(),
                'log_file' => null,
            ];
            $log = $this->writeDailyJsonLog('mapping_required', [
                'phase' => 'no_mapping_pos',
                'request' => ['brand_filter' => $brandFilter, 'dry_run' => $dryRun, 'as_of' => $asOf->format('c')],
                'api' => [
                    'list' => $built['api_list'] ?? null,
                    'validate' => $built['api_validate'] ?? null,
                ],
                'report' => [
                    'released_scanned' => $built['released_scanned'] ?? 0,
                    'candidates' => $built['candidates'] ?? 0,
                    'by_brand' => [],
                ],
                'response' => $empty,
            ]);
            $empty['log_file'] = $log['path'] ?? null;
            return $empty;
        }

        require_once base_path('app/services/PoWorkflowAssignmentService.php');
        $wf = new PoWorkflowAssignmentService();

        $sent = 0;
        $failed = 0;
        $skipped = 0;
        $errors = [];
        $allRecipients = [];
        $brandResults = [];

        require_once base_path('app/services/SimpleMailService.php');
        $mailCfg = function_exists('config') ? config('mail') : [];
        $fromEmail = (string) ($mailCfg['from']['address'] ?? 'apps@evolvclothing.com');
        $fromName = (string) ($mailCfg['from']['name'] ?? 'apps');
        $mailer = $dryRun ? null : new SimpleMailService($mailCfg);

        foreach ($byBrand as $brandCode => $rows) {
            $brandCode = strtoupper(trim((string) $brandCode));
            $pos = is_array($rows) ? $rows : [];
            $recipients = $this->resolveRecipientsForBrand($wf, $brandCode);
            if ($recipients === []) {
                $skipped++;
                $brandResults[$brandCode] = [
                    'brand' => $brandCode,
                    'po_count' => count($pos),
                    'pos' => array_column($pos, 'purchase_order'),
                    'recipient_count' => 0,
                    'recipients' => [],
                    'sent' => 0,
                    'skipped' => true,
                    'note' => 'No Mapping Required recipients configured for this brand',
                ];
                continue;
            }

            $emails = array_values(array_unique(array_filter(array_map(
                static fn(array $r): string => strtolower(trim((string) ($r['email'] ?? ''))),
                $recipients
            ), static fn(string $e): bool => $e !== '' && filter_var($e, FILTER_VALIDATE_EMAIL))));

            if ($emails === []) {
                $skipped++;
                $brandResults[$brandCode] = [
                    'brand' => $brandCode,
                    'po_count' => count($pos),
                    'pos' => array_column($pos, 'purchase_order'),
                    'recipient_count' => 0,
                    'recipients' => [],
                    'sent' => 0,
                    'skipped' => true,
                    'note' => 'Configured users have no valid email',
                ];
                continue;
            }

            $allRecipients = array_values(array_unique(array_merge($allRecipients, $emails)));
            $brandTitle = $this->brandDisplayName($brandCode);
            $subject = 'Mapping Required — ' . $brandTitle . ' (' . count($pos) . ' PO'
                . (count($pos) === 1 ? '' : 's') . ') — ' . $asOf->format('d M Y');
            $html = $this->buildEmailHtml($brandCode, $pos, $asOf, (string) ($built['live_url'] ?? $this->liveReportUrl()));

            if ($dryRun) {
                $brandResults[$brandCode] = [
                    'brand' => $brandCode,
                    'po_count' => count($pos),
                    'pos' => array_map(static function (array $r): array {
                        return [
                            'purchase_order' => $r['purchase_order'] ?? '',
                            'po_date' => $r['po_date'] ?? null,
                            'vendor' => $r['supplier_full_name'] ?? $r['supplier'] ?? '',
                            'items_count' => $r['items_count'] ?? null,
                            'mapping_items' => $r['mapping_items'] ?? null,
                        ];
                    }, $pos),
                    'recipient_count' => count($emails),
                    'recipients' => $emails,
                    'would_notify' => $emails,
                    'sent' => 0,
                    'dry_run' => true,
                ];
                continue;
            }

            $mail = $mailer->send($emails, $subject, $html, $fromEmail, $fromName);
            $mailSent = (int) ($mail['sent'] ?? 0);
            $mailFailed = (int) ($mail['failed'] ?? 0);
            $sent += $mailSent;
            $failed += $mailFailed;
            if ($mailFailed > 0 && is_array($mail['errors'] ?? null)) {
                foreach ($mail['errors'] as $err) {
                    $errors[] = $brandCode . ': ' . (string) $err;
                }
            }
            $brandResults[$brandCode] = [
                'brand' => $brandCode,
                'po_count' => count($pos),
                'pos' => array_column($pos, 'purchase_order'),
                'recipient_count' => count($emails),
                'recipients' => $emails,
                'sent' => $mailSent,
                'failed' => $mailFailed,
                'errors' => is_array($mail['errors'] ?? null) ? $mail['errors'] : [],
            ];
        }

        $poCount = (int) array_sum(array_map(
            static fn(array $b): int => (int) ($b['po_count'] ?? 0),
            $brandResults
        ));

        $ok = $dryRun
            ? true
            : ($sent > 0 || ($poCount === 0));

        $out = [
            'success' => $ok || ($dryRun && $poCount >= 0),
            'sent' => $sent,
            'failed' => $failed,
            'skipped' => $skipped,
            'errors' => $errors,
            'brand_filter' => $built['brand_filter'] ?? $brandFilter,
            'po_count' => $poCount,
            'brands' => $brandResults,
            'recipients' => $allRecipients,
            'error' => ($ok || $dryRun) ? null : ($errors[0] ?? 'Mail send failed'),
            'message' => $dryRun
                ? ('Dry run: ' . $poCount . ' Mapping Required PO(s) across ' . count($brandResults) . ' brand(s)')
                : ($sent > 0
                    ? ('Sent Mapping Required mail for ' . $poCount . ' PO(s)')
                    : ($poCount > 0
                        ? 'Mapping Required POs found but mail was not sent (check recipients / mail config)'
                        : 'No Mapping Required Released POs')),
            'dry_run' => $dryRun,
            'live_url' => $built['live_url'] ?? $this->liveReportUrl(),
            'log_file' => null,
        ];

        $log = $this->writeDailyJsonLog('mapping_required', [
            'phase' => $dryRun ? 'dry_run' : 'send',
            'request' => [
                'brand_filter' => $brandFilter,
                'dry_run' => $dryRun,
                'as_of' => $asOf->format('c'),
                'from' => ['email' => $fromEmail, 'name' => $fromName],
            ],
            'api' => [
                'list' => $built['api_list'] ?? null,
                'validate' => $built['api_validate'] ?? null,
            ],
            'report' => [
                'released_scanned' => $built['released_scanned'] ?? 0,
                'candidates' => $built['candidates'] ?? 0,
                'po_count' => $poCount,
                'by_brand' => $brandResults,
                'live_url' => $out['live_url'],
            ],
            'response' => [
                'success' => $out['success'],
                'sent' => $out['sent'],
                'failed' => $out['failed'],
                'skipped' => $out['skipped'],
                'errors' => $out['errors'],
                'message' => $out['message'],
                'recipients' => $out['recipients'],
            ],
        ]);
        $out['log_file'] = $log['path'] ?? null;

        return $out;
    }

    /**
     * @return array{success:bool,by_brand:array<string,list<array>>,brand_filter:?string,live_url:string,error:?string}
     */
    public function buildReport(?string $brandFilter = null): array
    {
        $brandFilter = strtoupper(trim((string) $brandFilter));
        $brandFilter = preg_replace('/\s+/', '', $brandFilter) ?? $brandFilter;
        if ($brandFilter === '') {
            $brandFilter = null;
        }

        require_once base_path('app/services/PoCostValidationService.php');
        require_once base_path('app/services/PoWorkflowAssignmentService.php');

        $wf = new PoWorkflowAssignmentService();
        $cfgMap = $wf->listMappingRequiredByBrand();
        $configured = array_keys(is_array($cfgMap['by_brand'] ?? null) ? $cfgMap['by_brand'] : []);
        $configured = array_values(array_filter(array_map(
            static function ($c): string {
                $code = strtoupper(trim((string) $c));
                return preg_replace('/\s+/', '', $code) ?? $code;
            },
            $configured
        ), static fn(string $c): bool => $c !== ''));

        if ($brandFilter !== null) {
            $targetBrands = [$brandFilter];
        } else {
            $targetBrands = $configured;
        }

        if ($targetBrands === []) {
            return [
                'success' => true,
                'by_brand' => [],
                'brand_filter' => $brandFilter,
                'live_url' => $this->liveReportUrl(),
                'error' => null,
                'note' => 'No brand Mapping Required recipients configured',
            ];
        }

        try {
            $listSvc = new PoCostValidationService();
            $filters = [
                'range' => 'all',
                'from' => '',
                'to' => '',
                'approved_status' => 'NotApproved',
                'mat_cat' => 'all',
                'page' => 1,
                'page_size' => 100,
            ];
            // When one brand requested, filter SAP list by that brand for speed
            if ($brandFilter !== null) {
                $filters['brand'] = $brandFilter;
            }

            $allRecords = [];
            $page = 1;
            $total = null;
            $listMeta = [
                'request' => $filters,
                'pages' => [],
                'server_total' => 0,
                'items_fetched' => 0,
            ];
            do {
                $filters['page'] = $page;
                $payload = $listSvc->listNotApprovedPurchaseOrders($filters);
                if (($payload['error'] ?? null) !== null && empty($payload['records'])) {
                    return [
                        'success' => false,
                        'by_brand' => [],
                        'brand_filter' => $brandFilter,
                        'live_url' => $this->liveReportUrl(),
                        'error' => 'Unable to fetch Released POs: ' . (string) $payload['error'],
                        'api_list' => array_merge($listMeta, ['error' => $payload['error']]),
                        'api_validate' => null,
                    ];
                }
                $rows = is_array($payload['records'] ?? null) ? $payload['records'] : [];
                foreach ($rows as $r) {
                    if (is_array($r)) {
                        $allRecords[] = $r;
                    }
                }
                $total = (int) ($payload['total'] ?? count($allRecords));
                $listMeta['pages'][] = [
                    'page' => $page,
                    'rows' => count($rows),
                    'total' => $total,
                ];
                $listMeta['server_total'] = $total;
                $listMeta['items_fetched'] = (int) ($payload['items_fetched'] ?? $listMeta['items_fetched']);
                $listMeta['all_purchase_orders_count'] = is_array($payload['all_purchase_orders'] ?? null)
                    ? count($payload['all_purchase_orders'])
                    : ($listMeta['all_purchase_orders_count'] ?? 0);
                $page++;
            } while ($page <= 50 && count($allRecords) < $total && $rows !== []);

            $listMeta['records_loaded'] = count($allRecords);

            if ($allRecords === []) {
                return [
                    'success' => true,
                    'by_brand' => [],
                    'brand_filter' => $brandFilter,
                    'live_url' => $this->liveReportUrl(),
                    'error' => null,
                    'note' => 'No Released POs found',
                    'api_list' => $listMeta,
                    'api_validate' => null,
                ];
            }

            // Keep only brands we care about (configured / filter)
            $candidates = [];
            foreach ($allRecords as $rec) {
                $brandCode = $this->matchBrandCode(
                    (string) ($rec['brand_name'] ?? $rec['brand_code'] ?? ''),
                    $targetBrands
                );
                if ($brandCode === null) {
                    continue;
                }
                $po = preg_replace('/\D/', '', (string) ($rec['purchase_order'] ?? '')) ?? '';
                if ($po === '') {
                    continue;
                }
                $candidates[] = [
                    'purchase_order' => ltrim($po, '0') !== '' ? ltrim($po, '0') : $po,
                    'po_date' => $rec['po_date'] ?? null,
                    'supplier' => $rec['supplier'] ?? '',
                    'supplier_full_name' => $rec['supplier_full_name'] ?? '',
                    'brand_name' => $rec['brand_name'] ?? $brandCode,
                    'brand_code' => $brandCode,
                    'items_count' => $rec['items_count'] ?? null,
                    'total_value' => $rec['total_value'] ?? null,
                    'currency' => $rec['currency'] ?? 'INR',
                    'mat_category' => $rec['mat_category'] ?? null,
                ];
            }

            if ($candidates === []) {
                return [
                    'success' => true,
                    'by_brand' => [],
                    'brand_filter' => $brandFilter,
                    'live_url' => $this->liveReportUrl(),
                    'error' => null,
                    'note' => 'No Released POs for brand filter / configured brands',
                    'released_scanned' => count($allRecords),
                    'candidates' => 0,
                    'api_list' => $listMeta,
                    'api_validate' => null,
                ];
            }

            $pos = array_values(array_unique(array_map(
                static fn(array $c): string => (string) $c['purchase_order'],
                $candidates
            )));
            $validated = [];
            $chunks = array_chunk($pos, 20);
            foreach ($chunks as $chunk) {
                $part = $listSvc->validateMany($chunk, 'all', 'validated', true);
                foreach ($part as $k => $v) {
                    $validated[$k] = $v;
                }
            }

            $validateMeta = [
                'request' => [
                    'pos_count' => count($pos),
                    'pos' => $pos,
                    'chunk_size' => 20,
                    'chunks' => count($chunks),
                    'mat_cat' => 'all',
                    'mode' => 'validated',
                    'list_light' => true,
                ],
                'buckets' => [],
                'errors' => [],
            ];

            $byBrand = [];
            foreach ($candidates as $c) {
                $po = (string) $c['purchase_order'];
                $payload = $validated[$po] ?? $validated[ltrim($po, '0')] ?? null;
                if (!is_array($payload)) {
                    // Treat validate miss as Mapping Required so ops still get notified
                    $status = 'MAPPING_REQUIRED';
                    $mappingItems = null;
                    $validateMeta['errors'][] = ['po' => $po, 'error' => 'validate_missing'];
                } else {
                    $status = $this->statusFromValidate($payload);
                    $summary = is_array($payload['summary'] ?? null) ? $payload['summary'] : [];
                    $mappingItems = (int) ($summary['exceptions'] ?? 0);
                    if (!empty($payload['error'])) {
                        $validateMeta['errors'][] = ['po' => $po, 'error' => (string) $payload['error']];
                    }
                }
                $validateMeta['buckets'][$po] = $status;
                if ($status !== 'MAPPING_REQUIRED') {
                    continue;
                }
                $brand = (string) $c['brand_code'];
                $c['status'] = 'Mapping Required';
                $c['mapping_items'] = $mappingItems;
                if (!isset($byBrand[$brand])) {
                    $byBrand[$brand] = [];
                }
                $byBrand[$brand][] = $c;
            }
            ksort($byBrand);

            $validateMeta['response_summary'] = [
                'validated' => count($validated),
                'mapping_required_pos' => (int) array_sum(array_map('count', $byBrand)),
                'brands' => count($byBrand),
            ];

            return [
                'success' => true,
                'by_brand' => $byBrand,
                'brand_filter' => $brandFilter,
                'live_url' => $this->liveReportUrl(),
                'error' => null,
                'released_scanned' => count($allRecords),
                'candidates' => count($candidates),
                'api_list' => $listMeta,
                'api_validate' => $validateMeta,
            ];
        } catch (Throwable $e) {
            return [
                'success' => false,
                'by_brand' => [],
                'brand_filter' => $brandFilter,
                'live_url' => $this->liveReportUrl(),
                'error' => $e->getMessage(),
                'api_list' => null,
                'api_validate' => null,
            ];
        }
    }

    /**
     * @param list<string> $targetBrands
     */
    private function matchBrandCode(string $brandName, array $targetBrands): ?string
    {
        $raw = strtoupper(trim($brandName));
        $raw = preg_replace('/\s+/', '', $raw) ?? $raw;
        if ($raw === '' || $raw === '—' || $raw === '-') {
            return null;
        }
        foreach ($targetBrands as $code) {
            $code = strtoupper(trim((string) $code));
            $code = preg_replace('/\s+/', '', $code) ?? $code;
            if ($code === '') {
                continue;
            }
            if ($raw === $code || str_starts_with($raw, $code) || str_contains($raw, $code)) {
                return $code;
            }
            if (!class_exists('SapPurchaseOrderService', false)) {
                require_once base_path('app/services/SapPurchaseOrderService.php');
            }
            if (class_exists('SapPurchaseOrderService') && method_exists('SapPurchaseOrderService', 'brandLabel')) {
                $label = strtoupper(trim((string) SapPurchaseOrderService::brandLabel($code)));
                $label = preg_replace('/\s+/', '', $label) ?? $label;
                if ($label !== '' && ($raw === $label || str_contains($raw, $label) || str_contains($label, $raw))) {
                    return $code;
                }
            }
        }
        return null;
    }

    /**
     * @param array<string,mixed> $payload
     */
    private function statusFromValidate(array $payload): string
    {
        // Prefer Classic View row rollup (same as Daily Report / existing-view-cache.js)
        $records = is_array($payload['records'] ?? null) ? $payload['records'] : [];
        if ($records !== []) {
            $mapping = 0;
            $review = 0;
            $pass = 0;
            foreach ($records as $r) {
                if (!is_array($r)) {
                    continue;
                }
                $kind = strtolower((string) ($r['row_kind'] ?? 'detail'));
                if (in_array($kind, ['footer', 'charge', 'tax'], true) || !empty($r['is_footer'])) {
                    continue;
                }
                $bucket = $this->rowStatusBucket($r);
                if ($bucket === 'mapping') {
                    $mapping++;
                } elseif ($bucket === 'review') {
                    $review++;
                } else {
                    $pass++;
                }
            }
            if ($mapping > 0) {
                return 'MAPPING_REQUIRED';
            }
            if ($review > 0) {
                return 'NEED_TO_REVIEW';
            }
            if ($pass > 0) {
                return 'PASSED';
            }
        }

        $summary = is_array($payload['summary'] ?? null) ? $payload['summary'] : [];
        $exceptions = (int) ($summary['exceptions'] ?? 0);
        $needsReview = (int) ($summary['needs_review'] ?? 0);
        $passed = (int) ($summary['passed'] ?? 0);
        if ($exceptions > 0) {
            return 'MAPPING_REQUIRED';
        }
        if ($needsReview > 0) {
            return 'NEED_TO_REVIEW';
        }
        if ($passed > 0 || !empty($summary['can_pass_po'])) {
            return 'PASSED';
        }
        // Empty / failed validate → Mapping Required
        return 'MAPPING_REQUIRED';
    }

    private function nVal(mixed $v): ?float
    {
        if ($v === null || $v === '') {
            return null;
        }
        if (is_string($v)) {
            $v = str_replace(',', '', $v);
        }
        if (!is_numeric($v)) {
            return null;
        }
        return (float) $v;
    }

    /** @param array<string,mixed> $r */
    private function hasCostingLink(array $r): bool
    {
        $matchedKey = trim((string) ($r['matched_line_key'] ?? ''));
        $costItem = trim((string) ($r['cost_item'] ?? $r['zcost_item'] ?? $r['costing_item_no'] ?? ''));
        $maktx = trim((string) ($r['maktx'] ?? ''));
        if (!empty($r['manual_match']) && ($matchedKey !== '' || $costItem !== '' || $maktx !== '')) {
            return true;
        }
        if ($matchedKey !== '' || $costItem !== '') {
            return true;
        }
        $quote = trim((string) ($r['costing_quotation_no'] ?? $r['matched_quotation'] ?? ''));
        $hasBudget = ($this->nVal($r['budget_cost_per_gmt'] ?? null) ?? 0) > 0
            || ($this->nVal($r['budget_cost_per_piece'] ?? null) ?? 0) > 0
            || ($this->nVal($r['total_inr'] ?? null) ?? 0) > 0
            || ($this->nVal($r['expected_unit_cost'] ?? null) ?? 0) > 0
            || ($this->nVal($r['budget_inr'] ?? null) ?? 0) > 0;
        return $quote !== '' && $hasBudget;
    }

    /** @param array<string,mixed> $r */
    private function needsMapping(array $r): bool
    {
        $hasBudget = ($this->nVal($r['budget_cost_per_gmt'] ?? null) ?? 0) > 0
            || ($this->nVal($r['budget_cost_per_piece'] ?? null) ?? 0) > 0
            || ($this->nVal($r['total_inr'] ?? null) ?? 0) > 0
            || ($this->nVal($r['expected_unit_cost'] ?? null) ?? 0) > 0
            || ($this->nVal($r['budget_inr'] ?? null) ?? 0) > 0;
        if (!$hasBudget && empty($r['manual_match']) && trim((string) ($r['matched_line_key'] ?? '')) === '') {
            $onlyQuote = trim((string) ($r['costing_quotation_no'] ?? $r['matched_quotation'] ?? '')) !== ''
                && trim((string) ($r['cost_item'] ?? $r['zcost_item'] ?? $r['costing_item_no'] ?? '')) === '';
            if ($onlyQuote || !$this->hasCostingLink($r)) {
                return true;
            }
        }
        return !$this->hasCostingLink($r);
    }

    /** @param array<string,mixed> $r */
    private function rowStatusBucket(array $r): string
    {
        if ($this->needsMapping($r) || !$this->hasCostingLink($r)) {
            return 'mapping';
        }
        $piece = $this->nVal($r['budget_cost_per_piece'] ?? $r['budget_cost_per_garment'] ?? null);
        $tot = $this->nVal($r['total_inr'] ?? $r['cost_total_inr'] ?? $r['budget_inr'] ?? null);
        $gmt = $this->nVal($r['budget_cost_per_gmt'] ?? $r['expected_unit_cost'] ?? null);
        $budget = ($piece !== null && $piece > 0) ? $piece
            : (($tot !== null && $tot > 0) ? $tot
            : (($gmt !== null && $gmt > 0) ? $gmt : null));
        $actual = $this->nVal($r['actual_cost'] ?? $r['po_unit_cost'] ?? $r['porate'] ?? $r['net_price'] ?? null);
        if ($budget !== null && $budget > 0 && $actual !== null && $actual > 0) {
            return ($actual > $budget + 0.005) ? 'review' : 'ok';
        }
        $st = strtoupper(str_replace(' ', '_', trim((string) ($r['status'] ?? ''))));
        if ($st === 'PASS' || $st === 'VALID') {
            return 'ok';
        }
        if ($st === 'NEEDS_REVIEW' || $st === 'AMBIGUOUS' || $st === 'EXCEPTION' || $st === 'FAIL'
            || str_contains($st, 'REVIEW') || str_contains($st, 'NEED') || str_contains($st, 'WARN')) {
            return 'review';
        }
        $vr = (string) ($r['validation_result'] ?? '');
        if (preg_match('/^pass\b/i', $vr)) {
            return 'ok';
        }
        $vrU = strtoupper($vr);
        if (str_contains($vrU, 'MAP') || str_contains($vrU, 'NOT_MATCH') || str_contains($vrU, 'UNMATCH')) {
            return 'mapping';
        }
        return 'review';
    }

    /** @param array<string,mixed> $payload */
    private function writeDailyJsonLog(string $kind, array $payload): array
    {
        try {
            require_once base_path('app/services/PoCostingValidation/DailyReportJsonLogger.php');
            return DailyReportJsonLogger::write($kind, $payload);
        } catch (Throwable $e) {
            return ['ok' => false, 'path' => null, 'error' => $e->getMessage()];
        }
    }

    /**
     * @return list<array{username:string,email:string}>
     */
    private function resolveRecipientsForBrand(PoWorkflowAssignmentService $wf, string $brandCode): array
    {
        $rows = $wf->recipientsForMappingRequiredBrand($brandCode);
        $out = [];
        $seen = [];
        $mailCfg = function_exists('config') ? config('mail') : [];
        $fallbackDomain = trim((string) ($mailCfg['fallback_domain'] ?? 'evolvclothing.com'));

        require_once base_path('app/services/PoValidationLogService.php');
        $userSvc = new PoValidationLogService();

        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $username = trim((string) ($row['username'] ?? ''));
            $email = trim((string) ($row['email'] ?? ''));
            if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                if ($username !== '' && !str_contains($username, '@')) {
                    $found = $userSvc->findUsersByUsernames([$username]);
                    $email = trim((string) ($found[0]['email'] ?? ''));
                }
            }
            if (($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) && $username !== '') {
                if (filter_var($username, FILTER_VALIDATE_EMAIL)) {
                    $email = $username;
                } else {
                    $email = strtolower($username) . '@' . $fallbackDomain;
                }
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            $key = strtolower($email);
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $out[] = [
                'username' => $username !== '' ? $username : $email,
                'email' => $email,
            ];
        }
        return $out;
    }

    private function brandDisplayName(string $brandCode): string
    {
        $code = strtoupper(trim($brandCode));
        $code = preg_replace('/\s+/', '', $code) ?? $code;
        if ($code === '') {
            return '';
        }
        if (!class_exists('SapPurchaseOrderService', false)) {
            require_once base_path('app/services/SapPurchaseOrderService.php');
        }
        $label = '';
        if (class_exists('SapPurchaseOrderService') && method_exists('SapPurchaseOrderService', 'brandLabel')) {
            $label = trim((string) SapPurchaseOrderService::brandLabel($code));
        }
        if ($label === '' || strcasecmp($label, $code) === 0) {
            return $code;
        }
        // e.g. G-STAR (G-ST)
        return $label . ' (' . $code . ')';
    }

    /**
     * @param list<array<string,mixed>> $pos
     */
    private function buildEmailHtml(string $brandCode, array $pos, DateTimeImmutable $asOf, string $liveUrl): string
    {
        $brandTitle = $this->brandDisplayName($brandCode);
        $brand = htmlspecialchars($brandTitle, ENT_QUOTES, 'UTF-8');
        $brandCodeEsc = htmlspecialchars($brandCode, ENT_QUOTES, 'UTF-8');
        $dateLabel = htmlspecialchars($asOf->format('d/m/Y H:i'), ENT_QUOTES, 'UTF-8');
        $live = htmlspecialchars($liveUrl, ENT_QUOTES, 'UTF-8');
        $count = count($pos);

        $rowsHtml = '';
        $i = 0;
        foreach ($pos as $r) {
            $i++;
            $po = htmlspecialchars('#' . (string) ($r['purchase_order'] ?? ''), ENT_QUOTES, 'UTF-8');
            $poDate = htmlspecialchars((string) ($r['po_date'] ?? '—'), ENT_QUOTES, 'UTF-8');
            $vendor = htmlspecialchars((string) ($r['supplier_full_name'] ?? $r['supplier'] ?? '—'), ENT_QUOTES, 'UTF-8');
            $items = htmlspecialchars((string) ($r['mapping_items'] ?? $r['items_count'] ?? '—'), ENT_QUOTES, 'UTF-8');
            $rowsHtml .= <<<HTML
<tr>
  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:12px;">{$i}</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f172a;font-size:13px;">{$po}</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;">{$poDate}</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;">{$vendor}</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;font-size:12px;font-weight:700;">{$items}</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">
    <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#fef08a;color:#a16207;font-size:11px;font-weight:800;">Mapping Required</span>
  </td>
</tr>
HTML;
        }

        return <<<HTML
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef2f7;font-family:Segoe UI,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:20px 12px;">
  <tr><td align="center">
  <table width="720" cellpadding="0" cellspacing="0" style="max-width:720px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="padding:22px 24px;background:#854d0e;color:#fff;">
        <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.85;">EVOLV · PO SALE COSTING</div>
        <div style="font-size:22px;font-weight:800;margin-top:4px;">Mapping Required — {$brand}</div>
        <div style="font-size:12px;margin-top:6px;opacity:.9;">Brand code {$brandCodeEsc} · {$count} Released PO(s) need costing mapping · {$dateLabel} IST</div>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 24px 8px;">
        <a href="{$live}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#ca8a04;color:#fff;text-decoration:none;font-size:13px;font-weight:800;">Open Released PO list</a>
      </td>
    </tr>
    <tr>
      <td style="padding:8px 24px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #fde68a;border-radius:12px;overflow:hidden;">
          <tr style="background:#fef9c3;">
            <th style="padding:10px 12px;text-align:left;font-size:11px;color:#854d0e;">#</th>
            <th style="padding:10px 12px;text-align:left;font-size:11px;color:#854d0e;">PO</th>
            <th style="padding:10px 12px;text-align:left;font-size:11px;color:#854d0e;">Date</th>
            <th style="padding:10px 12px;text-align:left;font-size:11px;color:#854d0e;">Vendor</th>
            <th style="padding:10px 12px;text-align:center;font-size:11px;color:#854d0e;">Items</th>
            <th style="padding:10px 12px;text-align:left;font-size:11px;color:#854d0e;">Status</th>
          </tr>
          {$rowsHtml}
        </table>
        <p style="margin:14px 0 0;font-size:12px;color:#64748b;line-height:1.45;">
          Only recipients configured under <strong>Workflow Assignment → Mapping Required Assignment</strong> for brand <strong>{$brand}</strong> receive this mail.
        </p>
      </td>
    </tr>
  </table>
  </td></tr>
</table>
</body>
</html>
HTML;
    }

    private function liveReportUrl(): string
    {
        $production = 'https://apps.evolvclothing.com/sap_reports';
        $appUrl = '';
        if (function_exists('config')) {
            $appUrl = rtrim((string) (config('app')['url'] ?? ''), '/');
        }
        if ($appUrl === '' || str_contains(strtolower($appUrl), 'localhost')) {
            $forced = trim((string) (getenv('EVOLV_PUBLIC_URL') ?: getenv('EVOLV_HTTP_HOST') ?: ''));
            if ($forced !== '') {
                if (!preg_match('#^https?://#i', $forced)) {
                    $forced = 'https://' . $forced;
                }
                $appUrl = rtrim($forced, '/');
                if (!preg_match('#/sap_reports$#i', $appUrl)) {
                    $appUrl .= '/sap_reports';
                }
            } else {
                // Local cron: keep localhost so ops can open list on same machine
                $host = trim((string) ($_SERVER['HTTP_HOST'] ?? ''));
                if ($host !== '') {
                    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
                    $appUrl = $scheme . '://' . $host . '/sap_reports';
                } else {
                    $appUrl = $production;
                }
            }
        }
        return $appUrl . '/posalecosting';
    }
}

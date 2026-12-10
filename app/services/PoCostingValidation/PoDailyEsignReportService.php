<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 20/11/2026
 * DESCRIPTION : Daily Released PO report — same KPIs as Released PO screen
 *               (Total / Valid / Need to Review / Mapping Required / Total Value),
 *               emailed to Daily Report Assignment recipients at 23:00 IST
*/
require_once base_path('app/core/Database.php');

class PoDailyEsignReportService
{
    private const TZ = 'Asia/Kolkata';
    private const TARGET_DAYS = 5;

    /**
     * Build snapshot (KPIs + pending rows) then email Daily Report assignees.
     *
     * @return array{success:bool,sent:int,failed:int,skipped:int,errors:list<string>,summary:array,recipients:list<string>,error:?string}
     */
    public function runAndSend(?DateTimeImmutable $asOf = null): array
    {
        $asOf = $asOf ?? new DateTimeImmutable('now', new DateTimeZone(self::TZ));
        $report = $this->buildReport($asOf);
        if (empty($report['success'])) {
            $fail = [
                'success' => false,
                'sent' => 0,
                'failed' => 0,
                'skipped' => 0,
                'errors' => [(string) ($report['error'] ?? 'Report build failed')],
                'summary' => $report['summary'] ?? $this->emptySummary(),
                'recipients' => [],
                'error' => (string) ($report['error'] ?? 'Report build failed'),
            ];
            $this->writeDailyJsonLog('daily_report', [
                'phase' => 'build_failed',
                'request' => ['as_of' => $asOf->format('c')],
                'response' => $fail,
                'report' => $report,
            ]);
            return $fail;
        }

        $recipients = $this->resolveRecipients();
        if ($recipients === []) {
            $fail = [
                'success' => false,
                'sent' => 0,
                'failed' => 0,
                'skipped' => 0,
                'errors' => ['No Daily Report assignees configured (Workflow → Daily Report Assignment)'],
                'summary' => $report['summary'],
                'recipients' => [],
                'error' => 'No Daily Report assignees configured',
            ];
            $this->writeDailyJsonLog('daily_report', [
                'phase' => 'no_recipients',
                'request' => ['as_of' => $asOf->format('c')],
                'response' => $fail,
                'report_summary' => $report['summary'] ?? [],
                'pending_count' => count($report['pending'] ?? []),
            ]);
            return $fail;
        }

        require_once base_path('app/services/SimpleMailService.php');
        $mailCfg = function_exists('config') ? config('mail') : [];
        $fromEmail = (string) ($mailCfg['from']['address'] ?? 'apps@evolvclothing.com');
        $fromName = (string) ($mailCfg['from']['name'] ?? 'apps');
        $subject = 'Released PO Daily Report — ' . $asOf->format('d M Y');
        $html = $this->buildEmailHtml($report, $asOf);

        $mailer = new SimpleMailService($mailCfg);
        $toEmails = array_column($recipients, 'email');
        $result = $mailer->send(
            $toEmails,
            $subject,
            $html,
            $fromEmail,
            $fromName
        );

        $out = [
            'success' => ((int) ($result['sent'] ?? 0)) > 0,
            'sent' => (int) ($result['sent'] ?? 0),
            'failed' => (int) ($result['failed'] ?? 0),
            'skipped' => 0,
            'errors' => is_array($result['errors'] ?? null) ? $result['errors'] : [],
            'summary' => $report['summary'],
            'recipients' => array_map(static fn ($r) => (string) ($r['email'] ?? ''), $recipients),
            'error' => ((int) ($result['sent'] ?? 0)) > 0
                ? null
                : (string) (($result['errors'][0] ?? null) ?: 'Mail send failed'),
            'log_file' => null,
        ];

        $log = $this->writeDailyJsonLog('daily_report', [
            'phase' => 'send',
            'request' => [
                'as_of' => $asOf->format('c'),
                'subject' => $subject,
                'from' => ['email' => $fromEmail, 'name' => $fromName],
                'to' => $toEmails,
            ],
            'api' => [
                'list' => $report['api_list'] ?? null,
                'validate' => $report['api_validate'] ?? null,
            ],
            'report' => [
                'summary' => $report['summary'] ?? [],
                'pending' => $report['pending'] ?? [],
                'live_url' => $report['live_url'] ?? null,
            ],
            'response' => [
                'mail' => $result,
                'success' => $out['success'],
                'sent' => $out['sent'],
                'failed' => $out['failed'],
                'errors' => $out['errors'],
            ],
        ]);
        $out['log_file'] = $log['path'] ?? null;

        return $out;
    }

    /**
     * @return array{success:bool,summary:array,pending:list<array>,live_url:string,error:?string}
     */
    public function buildReport(?DateTimeImmutable $asOf = null): array
    {
        $asOf = $asOf ?? new DateTimeImmutable('now', new DateTimeZone(self::TZ));
        $summary = $this->emptySummary();

        try {
            $snap = $this->loadReleasedPoSnapshot();
        } catch (Throwable $e) {
            return [
                'success' => false,
                'summary' => $summary,
                'pending' => [],
                'live_url' => $this->liveReportUrl(),
                'error' => 'Released PO snapshot failed: ' . $e->getMessage(),
            ];
        }

        if (empty($snap['success'])) {
            return [
                'success' => false,
                'summary' => $summary,
                'pending' => [],
                'live_url' => $this->liveReportUrl(),
                'error' => (string) ($snap['error'] ?? 'Unable to build Released PO daily report'),
            ];
        }

        $total = (int) ($snap['total'] ?? 0);
        $valid = (int) ($snap['valid'] ?? 0);
        $needReview = (int) ($snap['need_review'] ?? 0);
        $mapping = (int) ($snap['mapping_required'] ?? 0);
        $pending = is_array($snap['all_rows'] ?? null)
            ? $snap['all_rows']
            : (is_array($snap['attention_rows'] ?? null) ? $snap['attention_rows'] : []);

        $summary = [
            // Released PO screen KPIs
            'total_pos' => $total,
            'valid' => $valid,
            'need_review' => $needReview,
            'mapping_required' => $mapping,
            'currency' => (string) ($snap['currency'] ?? 'INR'),
            'valid_pct' => $total > 0 ? (int) round(($valid / $total) * 100) : 0,
            'need_review_pct' => $total > 0 ? (int) round(($needReview / $total) * 100) : 0,
            'mapping_pct' => $total > 0 ? (int) round(($mapping / $total) * 100) : 0,
            // Backward-compatible aliases for CLI / older callers
            'draft' => 0,
            'review' => $needReview,
            'released' => $total,
            'approved' => $valid,
            'total' => $total,
            'pending_for_sign' => count($pending),
            'as_of' => $asOf->format('d/m/Y H:i'),
            'sap_touched' => true,
            'sap_note' => (string) ($snap['note'] ?? 'Released PO list + costing validate'),
            'source_note' => (string) ($snap['source_note'] ?? 'released_po'),
            'rows_scanned' => $total,
        ];

        return [
            'success' => true,
            'summary' => $summary,
            'pending' => $pending,
            'live_url' => $this->liveReportUrl(),
            'api_list' => $snap['api_list'] ?? null,
            'api_validate' => $snap['api_validate'] ?? null,
            'error' => null,
        ];
    }

    /**
     * Latest row per PO from dbo.po_esign_requests.
     *
     * @return array<string, array<string,mixed>>
     */
    private function loadFromEsignRequests(PDO $pdo): array
    {
        $cols = $this->columnMap($pdo, 'po_esign_requests');
        $createdCol = $this->firstExisting($cols, [
            'CreatedAt', 'CreatedOn', 'UploadedAt', 'UploadedOn', 'RequestDate', 'created_at', 'uploaded_at',
        ]);
        $signedCol = $this->firstExisting($cols, [
            'ApprovedAt', 'SignedAt', 'CheckedAt', 'CompletedAt', 'approved_at', 'signed_at', 'checked_at',
        ]);
        $updatedCol = $this->firstExisting($cols, ['UpdatedAt', 'updated_at', 'ModifiedAt']);

        $sql = "
            SELECT
                Id,
                PoNumber,
                Status,
                AssignedToUser,
                ForwardedToUser,
                CurrentApprover,
                UploadedBy
                " . ($createdCol ? ", [{$createdCol}] AS UploadedAt" : ", NULL AS UploadedAt") . "
                " . ($signedCol ? ", [{$signedCol}] AS SignedAt" : ", NULL AS SignedAt") . "
                " . ($updatedCol ? ", [{$updatedCol}] AS UpdatedAt" : ", NULL AS UpdatedAt") . "
            FROM dbo.po_esign_requests
            WHERE ISNULL(IsDeleted, 0) = 0
            ORDER BY Id DESC
        ";

        $latestByPo = [];
        $stmt = $pdo->query($sql);
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            if (!is_array($row)) {
                continue;
            }
            $po = $this->normalizePo((string) ($row['PoNumber'] ?? ''));
            if ($po === '' || isset($latestByPo[$po])) {
                continue;
            }
            $latestByPo[$po] = $row;
        }
        return $latestByPo;
    }

    /**
     * Latest e-sign related row per PO from dbo.Pass_po_validtion.
     *
     * @return array<string, array<string,mixed>>
     */
    private function loadFromPassPoValidation(PDO $pdo): array
    {
        $sql = "
            SELECT TOP 5000
                purchase_order AS PoNumber,
                action,
                status AS Status,
                username AS UploadedBy,
                created_at AS UploadedAt,
                created_at AS UpdatedAt,
                CASE
                    WHEN LOWER(ISNULL(status, '')) LIKE N'%completed%'
                      OR LOWER(ISNULL(status, '')) LIKE N'%signed%'
                    THEN created_at
                    ELSE NULL
                END AS SignedAt,
                success
            FROM dbo.Pass_po_validtion
            WHERE LOWER(ISNULL(action, '')) IN (N'esign', N'pass', N'approve')
            ORDER BY id DESC
        ";
        $latestByPo = [];
        $stmt = $pdo->query($sql);
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            if (!is_array($row)) {
                continue;
            }
            $po = $this->normalizePo((string) ($row['PoNumber'] ?? ''));
            if ($po === '' || isset($latestByPo[$po])) {
                continue;
            }
            $status = strtolower(trim((string) ($row['Status'] ?? '')));
            $action = strtolower(trim((string) ($row['action'] ?? '')));
            // Normalize portal statuses into the same buckets as po_esign_requests
            if ($status === '' || str_contains($status, 'completed') || (str_contains($status, 'signed') && !str_contains($status, 'pending'))) {
                if (!empty($row['success']) || str_contains($status, 'completed')) {
                    $row['Status'] = 'completed';
                }
            } elseif (str_contains($status, 'fail') || str_contains($status, 'reject')) {
                $row['Status'] = 'rejected';
            } elseif ($action === 'esign') {
                $row['Status'] = 'pending_signature';
            } elseif ($action === 'pass' || $action === 'approve') {
                // Passed/approved in portal but still track as pending sign if not completed
                if (!$this->isCompletedStatus($status)) {
                    $row['Status'] = 'pending_signature';
                }
            }
            $latestByPo[$po] = $row;
        }
        return $latestByPo;
    }

    private function isCompletedStatus(string $raw): bool
    {
        $raw = strtolower(trim($raw));
        return in_array($raw, ['completed', 'signed_completed', 'fully_signed', 'e-sign completed', 'esign completed'], true)
            || str_contains($raw, 'e-sign completed')
            || str_contains($raw, 'esign completed');
    }

    private function isPendingStatus(string $raw): bool
    {
        $raw = strtolower(trim($raw));
        if ($raw === '' || in_array($raw, ['completed', 'rejected', 'not_started', 'approved'], true)) {
            return false;
        }
        if ($this->isCompletedStatus($raw)) {
            return false;
        }
        if (str_contains($raw, 'reject') || str_contains($raw, 'fail')) {
            return false;
        }
        // pending_* / signed (partial) / portal pending labels
        return true;
    }

    /**
     * Recipients = Daily Report Assignment ONLY (role = daily_report).
     * Approvers / viewers are never included.
     *
     * @return list<array{username:string,email:string}>
     */
    public function resolveRecipients(): array
    {
        $out = [];
        $seen = [];
        try {
            require_once base_path('app/services/PoWorkflowAssignmentService.php');
            $cfg = (new PoWorkflowAssignmentService())->getGlobalConfig();
            // HARD RULE: only daily_reporters — ignore approvers / viewers completely
            $rows = is_array($cfg['daily_reporters'] ?? null) ? $cfg['daily_reporters'] : [];
            $mailCfg = function_exists('config') ? config('mail') : [];
            $fallbackDomain = trim((string) ($mailCfg['fallback_domain'] ?? 'evolvclothing.com'));

            require_once base_path('app/services/PoValidationLogService.php');
            $userSvc = new PoValidationLogService();

            foreach ($rows as $row) {
                // Skip any row that somehow isn't a daily_report role
                $role = strtolower(trim((string) ($row['role'] ?? PoWorkflowAssignmentService::ROLE_DAILY_REPORT)));
                if ($role !== '' && $role !== PoWorkflowAssignmentService::ROLE_DAILY_REPORT
                    && $role !== 'daily' && $role !== 'dailyreport' && $role !== 'daily-report') {
                    continue;
                }
                $username = trim((string) ($row['username'] ?? ''));
                $email = trim((string) ($row['email'] ?? ''));
                if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    if ($username !== '') {
                        $found = $userSvc->findUsersByUsernames([$username]);
                        $email = trim((string) ($found[0]['email'] ?? ''));
                    }
                }
                if (($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) && $username !== '') {
                    $email = strtolower($username) . '@' . $fallbackDomain;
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
        } catch (Throwable $e) {
            error_log('PoDailyEsignReportService resolveRecipients: ' . $e->getMessage());
        }
        return $out;
    }

    /**
     * @param array{summary:array,pending:list<array>,live_url:string} $report
     */
    public function buildEmailHtml(array $report, DateTimeImmutable $asOf): string
    {
        $summary = $report['summary'] ?? $this->emptySummary();
        $pending = is_array($report['pending'] ?? null) ? $report['pending'] : [];
        $liveUrl = htmlspecialchars((string) ($report['live_url'] ?? '#'), ENT_QUOTES, 'UTF-8');
        $dateLabel = htmlspecialchars($asOf->format('d/m/Y H:i'), ENT_QUOTES, 'UTF-8');

        $totalN = (int) ($summary['total_pos'] ?? $summary['total'] ?? 0);
        $validN = (int) ($summary['valid'] ?? $summary['approved'] ?? 0);
        $needN = (int) ($summary['need_review'] ?? $summary['review'] ?? 0);
        $mapN = (int) ($summary['mapping_required'] ?? 0);
        $validPct = (int) ($summary['valid_pct'] ?? ($totalN > 0 ? (int) round(($validN / $totalN) * 100) : 0));
        $needPct = (int) ($summary['need_review_pct'] ?? ($totalN > 0 ? (int) round(($needN / $totalN) * 100) : 0));
        $mapPct = (int) ($summary['mapping_pct'] ?? ($totalN > 0 ? (int) round(($mapN / $totalN) * 100) : 0));

        $badgeStyles = [
            'MAPPING_REQUIRED' => 'background:#fef3c7;color:#a16207;',
            'NEED_TO_REVIEW' => 'background:#ffedd5;color:#c2410c;',
            'PASSED' => 'background:#dcfce7;color:#15803d;',
        ];

        // Email list: Valid + Need to Review + Mapping Required only (never Draft/Review e-sign)
        $listRows = [];
        foreach ($pending as $r) {
            if (!is_array($r)) {
                continue;
            }
            $bucket = strtoupper(trim((string) ($r['bucket'] ?? '')));
            if (!in_array($bucket, ['PASSED', 'NEED_TO_REVIEW', 'MAPPING_REQUIRED'], true)) {
                continue;
            }
            $listRows[] = $r;
        }
        $listN = count($listRows);

        $rowsHtml = '';
        if ($listRows === []) {
            $rowsHtml = '<tr><td colspan="5" style="padding:16px;text-align:center;color:#64748b;font-size:13px;">No Valid / Need to Review / Mapping Required POs right now.</td></tr>';
        } else {
            foreach ($listRows as $r) {
                $po = htmlspecialchars((string) ($r['purchase_order'] ?? ''), ENT_QUOTES, 'UTF-8');
                $poDate = htmlspecialchars((string) ($r['po_date'] ?? '-'), ENT_QUOTES, 'UTF-8');
                $brand = htmlspecialchars((string) ($r['brand_name'] ?? '-'), ENT_QUOTES, 'UTF-8');
                $items = htmlspecialchars((string) ($r['items_count'] ?? '0'), ENT_QUOTES, 'UTF-8');
                $bucket = strtoupper(trim((string) ($r['bucket'] ?? 'MAPPING_REQUIRED')));
                if (!isset($badgeStyles[$bucket])) {
                    $bucket = 'MAPPING_REQUIRED';
                }
                $statusText = htmlspecialchars((string) ($r['status'] ?? $bucket), ENT_QUOTES, 'UTF-8');
                $badgeCss = $badgeStyles[$bucket];
                $rowsHtml .= <<<HTML
    <tr>
    <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f172a;font-size:13px;">{$po}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;">{$poDate}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;">{$brand}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;text-align:center;">{$items}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">
        <span style="display:inline-block;padding:3px 10px;border-radius:999px;{$badgeCss}font-size:11px;font-weight:800;">{$statusText}</span>
    </td>
    </tr>
    HTML;
            }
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
        <td style="padding:22px 24px;background:#0f172a;color:#fff;">
            <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.85;">EVOLV · RELEASED PO</div>
            <div style="font-size:22px;font-weight:800;margin-top:4px;">Daily Report</div>
            <div style="font-size:12px;margin-top:6px;opacity:.8;">Valid / Need to Review / Mapping Required · Snapshot {$dateLabel}</div>
        </td>
        </tr>
        <tr>
        <td style="padding:18px 24px 8px;">
            <a href="{$liveUrl}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#2563eb;color:#fff;text-decoration:none;font-size:13px;font-weight:800;">View Released PO</a>
        </td>
        </tr>
        <tr>
        <td style="padding:8px 24px 18px;">
            <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
                <td width="33%" style="padding:4px;">
                <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:12px 6px;text-align:center;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:.05em;color:#047857;text-transform:uppercase;">Valid</div>
                    <div style="font-size:22px;font-weight:800;color:#15803d;margin-top:4px;">{$validN}</div>
                    <div style="font-size:10px;color:#64748b;margin-top:2px;">{$validPct}% of {$totalN}</div>
                </div>
                </td>
                <td width="33%" style="padding:4px;">
                <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 6px;text-align:center;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:.05em;color:#c2410c;text-transform:uppercase;">Need to Review</div>
                    <div style="font-size:22px;font-weight:800;color:#c2410c;margin-top:4px;">{$needN}</div>
                    <div style="font-size:10px;color:#64748b;margin-top:2px;">{$needPct}% of {$totalN}</div>
                </div>
                </td>
                <td width="34%" style="padding:4px;">
                <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 6px;text-align:center;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:.05em;color:#a16207;text-transform:uppercase;">Mapping Required</div>
                    <div style="font-size:22px;font-weight:800;color:#a16207;margin-top:4px;">{$mapN}</div>
                    <div style="font-size:10px;color:#64748b;margin-top:2px;">{$mapPct}% of {$totalN}</div>
                </div>
                </td>
            </tr>
            </table>
        </td>
        </tr>
        <tr>
        <td style="padding:4px 24px 8px;">
            <div style="font-size:14px;font-weight:800;color:#0f172a;">Valid / Need to Review / Mapping Required ({$listN})</div>
        </td>
        </tr>
        <tr>
        <td style="padding:0 16px 20px;">
            <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
            <tr style="background:#f8fafc;">
                <th align="left" style="padding:10px 12px;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#64748b;">PO Number</th>
                <th align="left" style="padding:10px 12px;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#64748b;">PO Date</th>
                <th align="left" style="padding:10px 12px;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#64748b;">Brand</th>
                <th align="center" style="padding:10px 12px;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#64748b;">Items</th>
                <th align="left" style="padding:10px 12px;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:#64748b;">Status</th>
            </tr>
            {$rowsHtml}
            </table>
        </td>
        </tr>
        <tr>
        <td style="padding:12px 24px 18px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;">
            Automated daily report · Released only (po_release_log ∩ SAP NotApproved) · Sent at 23:00 IST to Daily Report Assignment
        </td>
        </tr>
    </table>
    </td></tr>
</table>
</body>
</html>
HTML;
    }

    /**
     * Released PO screen snapshot — Total / Valid / Need Review / Mapping Required / Value.
     *
     * @return array<string,mixed>
     */
    private function loadReleasedPoSnapshot(): array
    {
        require_once base_path('app/services/PoCostValidationService.php');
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

        $allRecords = [];
        $allPosFromApi = [];
        $page = 1;
        $total = null;
        $currency = 'INR';
        $listMeta = [
            'request' => $filters,
            'pages' => [],
            'items_fetched' => 0,
            'server_total' => 0,
        ];
        do {
            $filters['page'] = $page;
            $payload = $listSvc->listNotApprovedPurchaseOrders($filters);
            if (($payload['error'] ?? null) !== null && empty($payload['records'])) {
                return [
                    'success' => false,
                    'error' => 'Unable to fetch Released POs: ' . (string) $payload['error'],
                    'api_list' => array_merge($listMeta, ['error' => $payload['error']]),
                ];
            }
            $rows = is_array($payload['records'] ?? null) ? $payload['records'] : [];
            foreach ($rows as $r) {
                if (is_array($r)) {
                    $allRecords[] = $r;
                }
            }
            if (is_array($payload['all_purchase_orders'] ?? null) && $payload['all_purchase_orders'] !== []) {
                foreach ($payload['all_purchase_orders'] as $poRaw) {
                    $po = $this->normalizePo((string) $poRaw);
                    if ($po !== '') {
                        $allPosFromApi[$po] = true;
                    }
                }
            }
            $total = (int) ($payload['total'] ?? count($allRecords));
            $totals = is_array($payload['totals'] ?? null) ? $payload['totals'] : [];
            $currency = (string) ($totals['currency'] ?? $currency);
            $listMeta['pages'][] = [
                'page' => $page,
                'rows' => count($rows),
                'total' => $total,
            ];
            $listMeta['items_fetched'] = (int) ($payload['items_fetched'] ?? $listMeta['items_fetched']);
            $listMeta['server_total'] = $total;
            $page++;
        } while ($page <= 50 && count($allRecords) < $total && $rows !== []);

        $listMeta['records_loaded'] = count($allRecords);
        $listMeta['all_purchase_orders_count'] = count($allPosFromApi);

        if ($allRecords === []) {
            return [
                'success' => true,
                'total' => 0,
                'valid' => 0,
                'need_review' => 0,
                'mapping_required' => 0,
                'currency' => $currency,
                'all_rows' => [],
                'attention_rows' => [],
                'source_note' => 'released_po=0',
                'note' => 'No Released POs',
                'api_list' => $listMeta,
                'api_validate' => null,
            ];
        }

        $pos = [];
        foreach ($allRecords as $r) {
            $po = $this->normalizePo((string) ($r['purchase_order'] ?? ''));
            if ($po !== '') {
                $pos[$po] = true;
            }
        }
        // Prefer full PO set from list API (before page slice) when present
        foreach (array_keys($allPosFromApi) as $po) {
            $pos[$po] = true;
        }
        $posList = array_keys($pos);
        // Chunk like Classic View (20) so cron does not time out mid-validate
        $validated = [];
        $chunks = array_chunk($posList, 20);
        foreach ($chunks as $chunk) {
            $part = $listSvc->validateMany($chunk, 'all', 'validated', true);
            foreach ($part as $k => $v) {
                $validated[$k] = $v;
            }
        }

        $valid = 0;
        $needReview = 0;
        $mapping = 0;
        $allRows = [];
        $validateMeta = [
            'request' => [
                'pos_count' => count($posList),
                'pos' => $posList,
                'chunk_size' => 20,
                'chunks' => count($chunks),
                'mat_cat' => 'all',
                'mode' => 'validated',
                'list_light' => true,
            ],
            'buckets' => [],
            'errors' => [],
        ];

        // Index list rows by PO for brand/date when validating extras from all_purchase_orders
        $listByPo = [];
        foreach ($allRecords as $r) {
            $po = $this->normalizePo((string) ($r['purchase_order'] ?? ''));
            if ($po !== '') {
                $listByPo[$po] = $r;
            }
        }

        foreach ($posList as $po) {
            $r = $listByPo[$po] ?? [
                'purchase_order' => $po,
                'po_date' => '',
                'brand_name' => '-',
                'items_count' => 0,
            ];
            $payload = $validated[$po] ?? $validated[ltrim($po, '0')] ?? null;
            if (!is_array($payload)) {
                $bucket = 'MAPPING_REQUIRED';
                $validateMeta['errors'][] = ['po' => $po, 'error' => 'validate_missing'];
            } else {
                $bucket = $this->statusFromValidate($payload);
                if (!empty($payload['error'])) {
                    $validateMeta['errors'][] = ['po' => $po, 'error' => (string) $payload['error']];
                }
            }

            if ($bucket === 'PASSED') {
                $valid++;
                $statusLabel = 'Valid';
            } elseif ($bucket === 'NEED_TO_REVIEW') {
                $needReview++;
                $statusLabel = 'Need to Review';
            } else {
                $mapping++;
                $bucket = 'MAPPING_REQUIRED';
                $statusLabel = 'Mapping Required';
            }
            $validateMeta['buckets'][$po] = $statusLabel;

            $poDateRaw = trim((string) ($r['po_date'] ?? ''));
            $poDateFmt = $poDateRaw;
            $dt = $this->parseDt($poDateRaw !== '' ? $poDateRaw : null);
            if ($dt) {
                $poDateFmt = $dt->format('d-M-Y');
            }

            $allRows[] = [
                'purchase_order' => $po,
                'po_date' => $poDateFmt,
                'brand_name' => (string) ($r['brand_name'] ?? '-'),
                'items_count' => (int) ($r['items_count'] ?? 0),
                'bucket' => $bucket,
                'status' => $statusLabel,
                'status_detail' => $statusLabel,
            ];
        }

        usort($allRows, static function (array $a, array $b): int {
            $rank = static function (string $bkt): int {
                if ($bkt === 'MAPPING_REQUIRED') {
                    return 0;
                }
                if ($bkt === 'NEED_TO_REVIEW') {
                    return 1;
                }
                return 2;
            };
            $cmp = $rank((string) ($a['bucket'] ?? '')) <=> $rank((string) ($b['bucket'] ?? ''));
            if ($cmp !== 0) {
                return $cmp;
            }
            return strcmp((string) ($b['po_date'] ?? ''), (string) ($a['po_date'] ?? ''));
        });

        $validateMeta['response_summary'] = [
            'validated' => count($validated),
            'valid' => $valid,
            'need_review' => $needReview,
            'mapping_required' => $mapping,
        ];

        return [
            'success' => true,
            'total' => count($allRows),
            'valid' => $valid,
            'need_review' => $needReview,
            'mapping_required' => $mapping,
            'currency' => $currency,
            'all_rows' => $allRows,
            'attention_rows' => $allRows,
            'source_note' => 'released_po=' . count($allRows)
                . ';valid=' . $valid
                . ';need_review=' . $needReview
                . ';mapping=' . $mapping,
            'note' => 'Released PO list + costing validateMany',
            'api_list' => $listMeta,
            'api_validate' => $validateMeta,
        ];
    }

    /** @param array<string,mixed> $payload */
    private function statusFromValidate(array $payload): string
    {
        // Prefer per-row rollup (same buckets as Classic View / Released list)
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
        return 'MAPPING_REQUIRED';
    }

    /** Numeric helper for Classic View-compatible rollup. */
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

    /** Same bar as existing-view-cache.js hasCostingLink. */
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

    /** Same bar as existing-view-cache.js needsMapping. */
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
        if ($this->hasCostingLink($r)) {
            return false;
        }
        return true;
    }

    /** Per-row status — matches Classic View existing-view-cache.js rowStatusOf. */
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

    private function formatIndianMoney(float $amount): string
    {
        $neg = $amount < 0;
        $amount = abs($amount);
        $parts = explode('.', number_format($amount, 2, '.', ''));
        $int = $parts[0];
        $dec = $parts[1] ?? '00';
        $last3 = substr($int, -3);
        $rest = substr($int, 0, -3);
        if ($rest !== '' && $rest !== false) {
            $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest) ?? $rest;
            $int = $rest . ',' . $last3;
        } else {
            $int = $last3;
        }
        return ($neg ? '-' : '') . $int . '.' . $dec;
    }

    /** @return array<string,mixed> */
    private function emptySummary(): array
    {
        return [
            'total_pos' => 0,
            'valid' => 0,
            'need_review' => 0,
            'mapping_required' => 0,
            'total_value' => 0.0,
            'currency' => 'INR',
            'valid_pct' => 0,
            'need_review_pct' => 0,
            'mapping_pct' => 0,
            'draft' => 0,
            'review' => 0,
            'released' => 0,
            'approved' => 0,
            'total' => 0,
            'pending_for_sign' => 0,
            'as_of' => '',
            'sap_touched' => false,
            'sap_note' => '',
            'source_note' => '',
            'rows_scanned' => 0,
        ];
    }

    private function liveReportUrl(): string
    {
        $production = 'https://apps.evolvclothing.com/sap_reports';
        $appUrl = '';
        if (function_exists('config')) {
            $appUrl = rtrim((string) (config('app')['url'] ?? ''), '/');
        }
        // Cron/CLI often has no HTTP_HOST, so config falls back to localhost — use production public URL.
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
                $appUrl = $production;
            }
        }
        return $appUrl . '/po-costing';
    }

    private function normalizePo(string $po): string
    {
        $po = strtoupper(trim(str_replace(['#', ' ', ','], '', $po)));
        if ($po === '' || !preg_match('/^\d+$/', $po)) {
            return $po;
        }
        $trimmed = ltrim($po, '0');
        return $trimmed === '' ? '0' : $trimmed;
    }

    private function statusLabel(string $raw, string $owner): string
    {
        $map = [
            'pending_kalai' => 'Under Review',
            'pending_signature' => 'Pending Signature',
            'pending_checker' => 'Under Review',
            'signed' => 'Partially Signed',
            'pending_authorised' => 'Pending Authorised',
        ];
        $base = $map[$raw] ?? ('Under Review');
        if ($owner !== '') {
            return $base . ' - ' . $owner;
        }
        return $base;
    }

    private function parseDt(mixed $v): ?DateTimeImmutable
    {
        if ($v === null || $v === '') {
            return null;
        }
        try {
            if ($v instanceof DateTimeInterface) {
                return DateTimeImmutable::createFromInterface($v)->setTimezone(new DateTimeZone(self::TZ));
            }
            $s = trim((string) $v);
            if ($s === '') {
                return null;
            }
            return new DateTimeImmutable($s, new DateTimeZone(self::TZ));
        } catch (Throwable $e) {
            return null;
        }
    }

    private function tableExists(PDO $pdo, string $table): bool
    {
        try {
            $safe = preg_replace('/[^A-Za-z0-9_]/', '', $table) ?? '';
            if ($safe === '') {
                return false;
            }
            $q = $pdo->query(
                "SELECT CASE WHEN OBJECT_ID(N'[dbo].[{$safe}]', N'U') IS NULL THEN 0 ELSE 1 END"
            );
            return (int) ($q->fetchColumn() ?: 0) === 1;
        } catch (Throwable $e) {
            return false;
        }
    }

    /** @return array<string,true> */
    private function columnMap(PDO $pdo, string $table): array
    {
        $out = [];
        try {
            $stmt = $pdo->prepare("
                SELECT COLUMN_NAME
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = ?
            ");
            $stmt->execute([$table]);
            while ($name = $stmt->fetchColumn()) {
                $out[(string) $name] = true;
            }
        } catch (Throwable $e) {
        }
        return $out;
    }

    /**
     * @param array<string,true> $cols
     * @param list<string> $candidates
     */
    private function firstExisting(array $cols, array $candidates): ?string
    {
        foreach ($candidates as $c) {
            if (isset($cols[$c])) {
                return $c;
            }
            foreach ($cols as $name => $_) {
                if (strcasecmp($name, $c) === 0) {
                    return $name;
                }
            }
        }
        return null;
    }

    /**
     * Best-effort SAP call so the daily job always touches SAP + DB.
     * @return array{ok:bool,note:string}
     */
    private function touchSapPurchaseOrders(DateTimeImmutable $asOf): array
    {
        try {
            if (!is_file(base_path('app/services/SapPurchaseOrderService.php'))) {
                return ['ok' => false, 'note' => 'SapPurchaseOrderService missing'];
            }
            require_once base_path('app/services/SapPurchaseOrderService.php');
            $svc = new SapPurchaseOrderService();
            $from = $asOf->format('Y-m-d');
            $to = $asOf->format('Y-m-d');
            if (method_exists($svc, 'listReport')) {
                try {
                    $svc->listReport([
                        'from' => $from,
                        'to' => $to,
                        'range' => 'custom',
                    ]);
                    return ['ok' => true, 'note' => 'SAP listReport touched for ' . $from];
                } catch (Throwable $e) {
                    // fall through
                }
            }
            SapPurchaseOrderService::brands();
            return ['ok' => true, 'note' => 'SAP brands touched'];
        } catch (Throwable $e) {
            return ['ok' => false, 'note' => $e->getMessage()];
        }
    }
}

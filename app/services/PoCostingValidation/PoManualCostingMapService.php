<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 11/11/2026
 * DESCRIPTION : Persist Manual Map Costing so all users see the same mapping for a PO
 */
require_once base_path('app/core/Database.php');

class PoManualCostingMapService
{
    private const TABLE = 'po_manual_costing_map';
    private const LOG_TABLE = 'po_manual_costing_map_log';

    /** @var bool|null */
    private static ?bool $tableReady = null;
    /** @var bool|null */
    private static ?bool $logReady = null;

    /**
     * Audit trail of every Map / Change / Remove action (who, when, old → new costing line).
     */
    private function ensureLogTable(PDO $pdo): bool
    {
        if (self::$logReady === true) {
            return true;
        }
        try {
            $pdo->exec("
                IF OBJECT_ID(N'[dbo].[" . self::LOG_TABLE . "]', N'U') IS NULL
                BEGIN
                    CREATE TABLE [dbo].[" . self::LOG_TABLE . "] (
                        [id] BIGINT IDENTITY(1,1) NOT NULL,
                        [purchase_order] NVARCHAR(20) NOT NULL,
                        [po_item] NVARCHAR(20) NOT NULL,
                        [material] NVARCHAR(100) NULL,
                        [po_desc] NVARCHAR(255) NULL,
                        [action] NVARCHAR(20) NOT NULL,
                        [old_quotation_no] NVARCHAR(40) NULL,
                        [old_zcost_item] NVARCHAR(100) NULL,
                        [old_maktx] NVARCHAR(255) NULL,
                        [old_zsection] NVARCHAR(80) NULL,
                        [old_total_inr] DECIMAL(18,6) NULL,
                        [new_quotation_no] NVARCHAR(40) NULL,
                        [new_zcost_item] NVARCHAR(100) NULL,
                        [new_maktx] NVARCHAR(255) NULL,
                        [new_zsection] NVARCHAR(80) NULL,
                        [new_total_inr] DECIMAL(18,6) NULL,
                        [acted_by] NVARCHAR(100) NULL,
                        [acted_at] DATETIME2 NOT NULL CONSTRAINT [DF_po_manual_costing_map_log_at] DEFAULT SYSDATETIME(),
                        CONSTRAINT [PK_po_manual_costing_map_log] PRIMARY KEY CLUSTERED ([id])
                    );
                    CREATE NONCLUSTERED INDEX [IX_po_manual_costing_map_log_po]
                        ON [dbo].[" . self::LOG_TABLE . "] ([purchase_order], [acted_at] DESC);
                END
            ");
            self::$logReady = true;
            return true;
        } catch (Throwable $e) {
            error_log('PoManualCostingMapService ensureLogTable: ' . $e->getMessage());
            self::$logReady = false;
            return false;
        }
    }

    /**
     * @param array<string,mixed>|null $old
     * @param array<string,mixed>|null $new
     */
    private function writeLog(PDO $pdo, string $action, string $po, string $poItem, string $material, string $poDesc, ?array $old, ?array $new, string $user): void
    {
        try {
            if (!$this->ensureLogTable($pdo)) {
                return;
            }
            $num = function ($v) {
                return ($v === null || $v === '') ? null : (float) $v;
            };
            $stmt = $pdo->prepare("
                INSERT INTO [dbo].[" . self::LOG_TABLE . "] (
                    purchase_order, po_item, material, po_desc, action,
                    old_quotation_no, old_zcost_item, old_maktx, old_zsection, old_total_inr,
                    new_quotation_no, new_zcost_item, new_maktx, new_zsection, new_total_inr,
                    acted_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([
                $po, $poItem, $material, mb_substr($poDesc, 0, 255), $action,
                $old['quotation_no'] ?? null, $old['zcost_item'] ?? null, $old['maktx'] ?? null, $old['zsection'] ?? null, $num($old['total_inr'] ?? null),
                $new['quotation_no'] ?? null, $new['zcost_item'] ?? null, $new['maktx'] ?? null, $new['zsection'] ?? null, $num($new['total_inr'] ?? null),
                $user,
            ]);
        } catch (Throwable $e) {
            error_log('PoManualCostingMapService writeLog: ' . $e->getMessage());
        }
    }

    /**
     * Remove the saved mapping of one PO item (row goes back to auto-match / Mapping Required).
     *
     * @return array{success:bool,removed:int,error:?string}
     */
    public function remove(string $purchaseOrder, string $poItem, string $material, string $user = 'system', string $poDesc = ''): array
    {
        $this->ensureTable();
        if (!$this->tableExists()) {
            return ['success' => false, 'removed' => 0, 'error' => 'Mapping table is missing.'];
        }
        $po = $this->displayPo($purchaseOrder);
        $item = $this->normItem($poItem);
        if ($po === '' || $item === '') {
            return ['success' => false, 'removed' => 0, 'error' => 'PO and PO item are required.'];
        }
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare("SELECT * FROM [dbo].[" . self::TABLE . "] WHERE purchase_order = ? AND po_item = ?");
            $stmt->execute([$po, $item]);
            $removed = 0;
            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                if ($material !== '' && $this->normMaterial((string) ($row['material'] ?? '')) !== $this->normMaterial($material)) {
                    continue;
                }
                $del = $pdo->prepare("DELETE FROM [dbo].[" . self::TABLE . "] WHERE id = ?");
                $del->execute([(int) $row['id']]);
                $removed += $del->rowCount();
                $this->writeLog($pdo, 'REMOVE', $po, $item, (string) ($row['material'] ?? ''), $poDesc, $row, null, $user);
            }
            return ['success' => true, 'removed' => $removed, 'error' => null];
        } catch (Throwable $e) {
            return ['success' => false, 'removed' => 0, 'error' => $e->getMessage()];
        }
    }

    /**
     * Audit log + current saved maps (so Mapping Log shows existing rows even before MAP/CHANGE/REMOVE events).
     *
     * @return list<array<string,mixed>>
     */
    public function listLog(string $purchaseOrder, int $limit = 300): array
    {
        $po = $this->displayPo($purchaseOrder);
        if ($po === '') {
            return [];
        }
        $limit = max(1, min(1000, $limit));
        $rows = [];
        try {
            $pdo = Database::connection();
            if ($this->ensureLogTable($pdo)) {
                $stmt = $pdo->prepare("
                    SELECT TOP {$limit} *
                    FROM [dbo].[" . self::LOG_TABLE . "]
                    WHERE purchase_order = ?
                    ORDER BY acted_at DESC, id DESC
                ");
                $stmt->execute([$po]);
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            }
        } catch (Throwable $e) {
            error_log('PoManualCostingMapService listLog: ' . $e->getMessage());
            $rows = [];
        }

        // Always include current saved maps (including Packing) so the modal is not empty for older data
        $current = $this->listCurrentMapsRaw($po);
        foreach ($current as $m) {
            // Skip if a MAP/CHANGE already covers this exact current line
            $already = false;
            foreach ($rows as $r) {
                $act = strtoupper((string) ($r['action'] ?? ''));
                if (($act === 'MAP' || $act === 'CHANGE' || $act === 'CURRENT')
                    && $this->normItem((string) ($r['po_item'] ?? '')) === $this->normItem((string) ($m['po_item'] ?? ''))
                    && $this->normMaterial((string) ($r['material'] ?? '')) === $this->normMaterial((string) ($m['material'] ?? ''))
                    && trim((string) ($r['new_zcost_item'] ?? '')) === trim((string) ($m['zcost_item'] ?? ''))
                ) {
                    $already = true;
                    break;
                }
            }
            if ($already) {
                continue;
            }
            $rows[] = [
                'id' => 0,
                'purchase_order' => $po,
                'po_item' => (string) ($m['po_item'] ?? ''),
                'material' => (string) ($m['material'] ?? ''),
                'po_desc' => (string) ($m['maktx'] ?? ''),
                'action' => 'CURRENT',
                'old_quotation_no' => null,
                'old_zcost_item' => null,
                'old_maktx' => null,
                'old_zsection' => null,
                'old_total_inr' => null,
                'new_quotation_no' => $m['quotation_no'] ?? null,
                'new_zcost_item' => $m['zcost_item'] ?? null,
                'new_maktx' => $m['maktx'] ?? null,
                'new_zsection' => $m['zsection'] ?? null,
                'new_total_inr' => $m['total_inr'] ?? null,
                'acted_by' => (string) ($m['updated_by'] ?? $m['created_by'] ?? 'saved'),
                'acted_at' => (string) ($m['updated_at'] ?? $m['created_at'] ?? ''),
            ];
        }

        usort($rows, static function ($a, $b) {
            return strcmp((string) ($b['acted_at'] ?? ''), (string) ($a['acted_at'] ?? ''));
        });
        return array_slice($rows, 0, $limit);
    }

    /**
     * All saved maps for a PO (includes Packing) — for Mapping Log display.
     *
     * @return list<array<string,mixed>>
     */
    private function listCurrentMapsRaw(string $po): array
    {
        $this->ensureTable();
        if (!$this->tableExists() || $po === '') {
            return [];
        }
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare("
                SELECT *
                FROM [dbo].[" . self::TABLE . "]
                WHERE purchase_order = ?
                ORDER BY updated_at DESC, id DESC
            ");
            $stmt->execute([$po]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            return [];
        }
    }

    public function tableExists(?PDO $pdo = null): bool
    {
        if (self::$tableReady === true) {
            return true;
        }
        try {
            $pdo = $pdo ?? Database::connection();
            $stmt = $pdo->query(
                "SELECT CASE WHEN OBJECT_ID(N'[dbo].[" . self::TABLE . "]', N'U') IS NULL THEN 0 ELSE 1 END AS ok"
            );
            $ok = (int) ($stmt->fetchColumn() ?: 0) === 1;
            self::$tableReady = $ok;
            return $ok;
        } catch (Throwable $e) {
            self::$tableReady = false;
            return false;
        }
    }

    public function ensureTable(): void
    {
        try {
            $pdo = Database::connection();
            if ($this->tableExists($pdo)) {
                return;
            }
            try {
                $pdo->exec("
                    IF OBJECT_ID(N'[dbo].[" . self::TABLE . "]', N'U') IS NULL
                    BEGIN
                        CREATE TABLE [dbo].[" . self::TABLE . "] (
                            [id] BIGINT IDENTITY(1,1) NOT NULL,
                            [purchase_order] NVARCHAR(20) NOT NULL,
                            [po_item] NVARCHAR(20) NOT NULL,
                            [material] NVARCHAR(100) NULL,
                            [mat_cat] NVARCHAR(20) NULL,
                            [quotation_no] NVARCHAR(40) NULL,
                            [zcost_item] NVARCHAR(100) NULL,
                            [maktx] NVARCHAR(255) NULL,
                            [zsection] NVARCHAR(80) NULL,
                            [total_inr] DECIMAL(18,6) NULL,
                            [gross] DECIMAL(18,6) NULL,
                            [currency] NVARCHAR(10) NULL,
                            [convr] DECIMAL(18,6) NULL,
                            [unit] NVARCHAR(20) NULL,
                            [line_no] NVARCHAR(40) NULL,
                            [matched_line_key] NVARCHAR(120) NULL,
                            [payload_json] NVARCHAR(MAX) NULL,
                            [created_by] NVARCHAR(100) NULL,
                            [updated_by] NVARCHAR(100) NULL,
                            [created_at] DATETIME2 NOT NULL CONSTRAINT [DF_po_manual_costing_map_created] DEFAULT SYSUTCDATETIME(),
                            [updated_at] DATETIME2 NOT NULL CONSTRAINT [DF_po_manual_costing_map_updated] DEFAULT SYSUTCDATETIME(),
                            CONSTRAINT [PK_po_manual_costing_map] PRIMARY KEY CLUSTERED ([id])
                        );
                        CREATE UNIQUE NONCLUSTERED INDEX [UX_po_manual_costing_map_po_item_mat]
                            ON [dbo].[" . self::TABLE . "] ([purchase_order], [po_item], [material]);
                    END
                ");
                self::$tableReady = null;
                $this->tableExists($pdo);
            } catch (Throwable $createErr) {
                error_log('PoManualCostingMapService ensureTable: ' . $createErr->getMessage());
                self::$tableReady = false;
            }
        } catch (Throwable $e) {
            error_log('PoManualCostingMapService ensureTable connect: ' . $e->getMessage());
            self::$tableReady = false;
        }
    }

    private function displayPo(string $po): string
    {
        $digits = preg_replace('/\D/', '', $po) ?? '';
        $display = ltrim($digits, '0');
        return $display !== '' ? $display : ($digits !== '' ? $digits : '');
    }

    private function normItem(string $item): string
    {
        $digits = preg_replace('/\D/', '', $item) ?? '';
        $n = ltrim($digits, '0');
        return $n !== '' ? $n : ($digits !== '' ? $digits : trim($item));
    }

    private function normMaterial(string $material): string
    {
        $m = strtoupper(trim($material));
        if ($m === '') {
            return '';
        }
        // Align padded SAP material codes (000000001234567890 ↔ 1234567890)
        if (preg_match('/^\d+$/', $m)) {
            $n = ltrim($m, '0');
            return $n !== '' ? $n : $m;
        }
        return $m;
    }

    private function mapKey(string $poItem, string $material): string
    {
        return strtolower($this->normItem($poItem) . '|' . $this->normMaterial($material));
    }

    /**
     * @param array<string,mixed> $payload
     * @return array{success:bool,id:?int,error:?string}
     */
    public function upsert(array $payload): array
    {
        $this->ensureTable();
        if (!$this->tableExists()) {
            return [
                'success' => false,
                'id' => null,
                'error' => 'Table dbo.po_manual_costing_map is missing. Ask DBA to run sql/po_manual_costing_map.sql once.',
            ];
        }

        $po = $this->displayPo((string) ($payload['purchase_order'] ?? $payload['po'] ?? ''));
        $poItem = $this->normItem((string) ($payload['po_item'] ?? $payload['poitem'] ?? ''));
        $materialRaw = trim((string) ($payload['material'] ?? ''));
        $material = $this->normMaterial($materialRaw);
        if ($po === '' || $poItem === '') {
            return ['success' => false, 'id' => null, 'error' => 'PO and PO item are required.'];
        }

        $zsecIn = strtolower(trim((string) ($payload['zsection'] ?? $payload['cost_section'] ?? '')));
        if ($zsecIn === 'packing') {
            return ['success' => false, 'id' => null, 'error' => 'Packing lines cannot be mapped. Select a Trims line.'];
        }

        $user = trim((string) ($payload['updated_by'] ?? $payload['created_by'] ?? 'system'));
        $row = [
            'purchase_order' => $po,
            'po_item' => $poItem,
            'material' => $material !== '' ? $material : $materialRaw,
            'mat_cat' => trim((string) ($payload['mat_cat'] ?? '')),
            'quotation_no' => trim((string) ($payload['quotation_no'] ?? $payload['costing_quotation_no'] ?? '')),
            'zcost_item' => trim((string) ($payload['zcost_item'] ?? $payload['cost_item'] ?? '')),
            'maktx' => trim((string) ($payload['maktx'] ?? $payload['cost_description'] ?? '')),
            'zsection' => trim((string) ($payload['zsection'] ?? $payload['cost_section'] ?? '')),
            'total_inr' => $this->numOrNull($payload['total_inr'] ?? $payload['cost_total_inr'] ?? null),
            'gross' => $this->numOrNull($payload['gross'] ?? null),
            'currency' => trim((string) ($payload['currency'] ?? $payload['budget_currency'] ?? 'INR')),
            'convr' => $this->numOrNull($payload['convr'] ?? $payload['budget_conv_rt'] ?? null),
            'unit' => trim((string) ($payload['unit'] ?? $payload['buom'] ?? '')),
            'line_no' => trim((string) ($payload['line_no'] ?? $payload['matched_line_no'] ?? '')),
            'matched_line_key' => trim((string) ($payload['matched_line_key'] ?? '')),
            'payload_json' => (string) json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'updated_by' => $user !== '' ? $user : 'system',
        ];

        try {
            $pdo = Database::connection();
            $storeMaterial = $material !== '' ? $material : $materialRaw;
            $existing = $pdo->prepare("
                SELECT * FROM [dbo].[" . self::TABLE . "]
                WHERE purchase_order = ?
                  AND po_item = ?
            ");
            $existing->execute([$po, $poItem]);
            $id = 0;
            $oldRow = null;
            while ($ex = $existing->fetch(PDO::FETCH_ASSOC)) {
                $exMat = $this->normMaterial((string) ($ex['material'] ?? ''));
                if ($exMat === $this->normMaterial($storeMaterial)
                    || trim((string) ($ex['material'] ?? '')) === trim($storeMaterial)) {
                    $id = (int) ($ex['id'] ?? 0);
                    $oldRow = $ex;
                    break;
                }
            }
            $poDesc = trim((string) ($payload['po_desc'] ?? ''));

            if ($id > 0) {
                $stmt = $pdo->prepare("
                    UPDATE [dbo].[" . self::TABLE . "] SET
                        material = ?, mat_cat = ?, quotation_no = ?, zcost_item = ?, maktx = ?, zsection = ?,
                        total_inr = ?, gross = ?, currency = ?, convr = ?, unit = ?,
                        line_no = ?, matched_line_key = ?, payload_json = ?,
                        updated_by = ?, updated_at = SYSUTCDATETIME()
                    WHERE id = ?
                ");
                $stmt->execute([
                    $storeMaterial, $row['mat_cat'], $row['quotation_no'], $row['zcost_item'], $row['maktx'], $row['zsection'],
                    $row['total_inr'], $row['gross'], $row['currency'], $row['convr'], $row['unit'],
                    $row['line_no'], $row['matched_line_key'], $row['payload_json'],
                    $row['updated_by'], $id,
                ]);
                $this->writeLog($pdo, 'CHANGE', $po, $poItem, $storeMaterial, $poDesc, $oldRow, $row, $row['updated_by']);
                return ['success' => true, 'id' => $id, 'error' => null];
            }

            $stmt = $pdo->prepare("
                INSERT INTO [dbo].[" . self::TABLE . "] (
                    purchase_order, po_item, material, mat_cat, quotation_no, zcost_item, maktx, zsection,
                    total_inr, gross, currency, convr, unit, line_no, matched_line_key, payload_json,
                    created_by, updated_by
                )
                OUTPUT INSERTED.id
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([
                $row['purchase_order'], $row['po_item'], $storeMaterial, $row['mat_cat'],
                $row['quotation_no'], $row['zcost_item'], $row['maktx'], $row['zsection'],
                $row['total_inr'], $row['gross'], $row['currency'], $row['convr'], $row['unit'],
                $row['line_no'], $row['matched_line_key'], $row['payload_json'],
                $row['updated_by'], $row['updated_by'],
            ]);
            $newId = (int) ($stmt->fetchColumn() ?: 0);
            $this->writeLog($pdo, 'MAP', $po, $poItem, $storeMaterial, $poDesc, null, $row, $row['updated_by']);
            return ['success' => true, 'id' => $newId > 0 ? $newId : null, 'error' => null];
        } catch (Throwable $e) {
            return ['success' => false, 'id' => null, 'error' => $e->getMessage()];
        }
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listForPo(string $purchaseOrder): array
    {
        $this->ensureTable();
        if (!$this->tableExists()) {
            return [];
        }
        $po = $this->displayPo($purchaseOrder);
        if ($po === '') {
            return [];
        }
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare("
                SELECT *
                FROM [dbo].[" . self::TABLE . "]
                WHERE purchase_order = ?
                ORDER BY updated_at DESC, id DESC
            ");
            $stmt->execute([$po]);
            $all = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            // Packing lines are never mapped (Trims only) — hide old saved Packing maps from every consumer
            return array_values(array_filter($all, static function ($m) {
                return strcasecmp(trim((string) ($m['zsection'] ?? '')), 'Packing') !== 0;
            }));
        } catch (Throwable $e) {
            return [];
        }
    }

    /**
     * Apply saved manual mappings onto validate records (shared for all users).
     * Optional $costLines backfills Budget Per.Price (PURP) for older maps that omitted it.
     *
     * @param list<array<string,mixed>> $records
     * @param list<array<string,mixed>> $costLines
     * @return list<array<string,mixed>>
     */
    public function applyToRecords(string $purchaseOrder, array $records, array $costLines = []): array
    {
        if ($records === []) {
            return $records;
        }

        $maps = $this->listForPo($purchaseOrder);
        $byKey = [];
        foreach ($maps as $m) {
            // Packing lines are never applied (Trims lines only) — old saved Packing maps are ignored
            if (strcasecmp(trim((string) ($m['zsection'] ?? '')), 'Packing') === 0) {
                continue;
            }
            $key = $this->mapKey((string) ($m['po_item'] ?? ''), (string) ($m['material'] ?? ''));
            if ($key === '|' || isset($byKey[$key])) {
                continue;
            }
            $byKey[$key] = $m;
        }

        foreach ($records as &$rec) {
            if (!empty($rec['is_footer']) || !empty($rec['_footer'])) {
                continue;
            }
            if ($byKey !== []) {
                $poItem = (string) ($rec['poitem'] ?? $rec['po_item'] ?? '');
                $material = (string) ($rec['material'] ?? '');
                $key = $this->mapKey($poItem, $material);
                $m = $byKey[$key] ?? null;
                if ($m === null && $material !== '') {
                    // Fallback: same PO item only when material blank on either side
                    $itemOnly = strtolower($this->normItem($poItem) . '|');
                    foreach ($byKey as $k => $cand) {
                        if (str_starts_with($k, $itemOnly) || $this->normItem((string) ($cand['po_item'] ?? '')) === $this->normItem($poItem)) {
                            if (strcasecmp(trim((string) ($cand['material'] ?? '')), trim($material)) === 0
                                || trim((string) ($cand['material'] ?? '')) === '') {
                                $m = $cand;
                                break;
                            }
                        }
                    }
                }
                if ($m !== null) {
                    $rec = $this->mergeMappingIntoRecord($rec, $m);
                }
            }
            // Always backfill PURP when missing (manual map or auto-match gap)
            $rec = $this->fillPurpFromCostLines($rec, $costLines);
        }
        unset($rec);

        return $records;
    }

    /**
     * Budget Per.Price = zCOST PURP — recover from cost lines when the record/map omitted it.
     *
     * @param array<string,mixed> $rec
     * @param list<array<string,mixed>> $costLines
     * @return array<string,mixed>
     */
    private function fillPurpFromCostLines(array $rec, array $costLines): array
    {
        $existing = $this->numOrNull($rec['purp'] ?? $rec['budget_per_price'] ?? null);
        if ($existing !== null && $existing > 0) {
            $rec['purp'] = $existing;
            $rec['budget_per_price'] = $existing;
            return $rec;
        }
        if ($costLines === []) {
            return $rec;
        }

        $line = $this->findCostLineForRecord($rec, $costLines);
        if ($line === null) {
            return $rec;
        }
        $purp = $this->numOrNull($line['purp'] ?? $line['PURP'] ?? $line['Purp'] ?? null);
        if ($purp !== null && $purp > 0) {
            $rec['purp'] = $purp;
            $rec['budget_per_price'] = $purp;
        }
        return $rec;
    }

    /**
     * @param array<string,mixed> $rec
     * @param list<array<string,mixed>> $costLines
     * @return array<string,mixed>|null
     */
    private function findCostLineForRecord(array $rec, array $costLines): ?array
    {
        $zItem = trim((string) ($rec['zcost_item'] ?? $rec['cost_item'] ?? $rec['costing_item_no'] ?? ''));
        $maktx = strtolower(trim((string) ($rec['cost_description'] ?? $rec['maktx'] ?? '')));
        $quote = preg_replace('/\D/', '', (string) ($rec['costing_quotation_no'] ?? $rec['matched_quotation'] ?? '')) ?? '';
        $tot = $this->numOrNull($rec['budget_cost_per_gmt'] ?? $rec['total_inr'] ?? $rec['cost_total_inr'] ?? null);
        $lineNo = trim((string) ($rec['matched_line_no'] ?? $rec['line_no'] ?? ''));
        $matchedKey = trim((string) ($rec['matched_line_key'] ?? ''));

        $best = null;
        foreach ($costLines as $i => $line) {
            if (!is_array($line)) {
                continue;
            }
            $purp = $this->numOrNull($line['purp'] ?? $line['PURP'] ?? $line['Purp'] ?? null);
            if ($purp === null || $purp <= 0) {
                continue;
            }
            $key = implode('|', [
                (string) ($line['quotation_no'] ?? ''),
                (string) ($line['so_item'] ?? ''),
                (string) ($line['line_no'] ?? ''),
                (string) ($line['item'] ?? ''),
                (string) ($line['maktx'] ?? $line['description'] ?? ''),
                (string) $i,
            ]);
            if ($matchedKey !== '' && $key === $matchedKey) {
                return $line;
            }
            $lItem = trim((string) ($line['item'] ?? $line['zcost_item'] ?? $line['costing_item_no'] ?? ''));
            $lQuote = preg_replace('/\D/', '', (string) ($line['quotation_no'] ?? $line['costing_quotation_no'] ?? '')) ?? '';
            $lMaktx = strtolower(trim((string) ($line['maktx'] ?? $line['description'] ?? '')));
            $lLine = trim((string) ($line['line_no'] ?? ''));
            $lTot = $this->numOrNull($line['total_inr'] ?? null);

            if ($zItem !== '' && $lItem === $zItem && ($quote === '' || $lQuote === $quote)) {
                if ($lineNo === '' || $lLine === $lineNo) {
                    return $line;
                }
                $best = $best ?? $line;
            }
            if ($maktx !== '' && $lMaktx === $maktx) {
                if ($tot !== null && $lTot !== null && abs($lTot - $tot) < 0.02) {
                    return $line;
                }
                $best = $best ?? $line;
            }
        }
        return $best;
    }

    /**
     * @param array<string,mixed> $rec
     * @param array<string,mixed> $m
     * @return array<string,mixed>
     */
    private function mergeMappingIntoRecord(array $rec, array $m): array
    {
        $extra = [];
        if (!empty($m['payload_json'])) {
            $decoded = json_decode((string) $m['payload_json'], true);
            if (is_array($decoded)) {
                $extra = $decoded;
            }
        }

        $totalInr = $this->numOrNull($m['total_inr'] ?? $extra['total_inr'] ?? null);
        $gross = $this->numOrNull($m['gross'] ?? $extra['gross'] ?? null);
        $budget = null;
        if ($totalInr !== null && $totalInr > 0) {
            $budget = round($totalInr, 6); // direct zCOST TOTALINR (no ÷ GROSS)
        } elseif (isset($extra['budget_cost_per_gmt'])) {
            $budget = $this->numOrNull($extra['budget_cost_per_gmt']);
        }

        $zItem = trim((string) ($m['zcost_item'] ?? $extra['zcost_item'] ?? ''));
        $maktx = trim((string) ($m['maktx'] ?? $extra['maktx'] ?? ''));
        $section = trim((string) ($m['zsection'] ?? $extra['zsection'] ?? ''));
        $quote = trim((string) ($m['quotation_no'] ?? $extra['quotation_no'] ?? ''));
        $curr = trim((string) ($m['currency'] ?? $extra['currency'] ?? $rec['budget_currency'] ?? 'INR'));
        $convr = $this->numOrNull($m['convr'] ?? $extra['convr'] ?? $rec['budget_conv_rt'] ?? null);

        $rec['zcost_item'] = $zItem;
        $rec['cost_item'] = $zItem;
        $rec['costing_item_no'] = $zItem;
        $rec['costing_quotation_no'] = $quote;
        $rec['matched_quotation'] = $quote;
        $rec['maktx'] = $maktx;
        $rec['cost_description'] = $maktx;
        $rec['cost_section'] = $section;
        $rec['zsection'] = $section;
        if ($totalInr !== null) {
            $rec['total_inr'] = $totalInr;
            $rec['cost_total_inr'] = $totalInr;
            $rec['budget_inr'] = $totalInr;
            // Must set piece so refresh statusDisplay matches Map Costing apply
            // (client compares ACTUAL vs Total INR, not only TotalINR/Gross).
            $rec['budget_cost_per_piece'] = round($totalInr, 4);
        } elseif (isset($extra['budget_cost_per_piece'])) {
            $piece = $this->numOrNull($extra['budget_cost_per_piece']);
            if ($piece !== null && $piece > 0) {
                $rec['budget_cost_per_piece'] = $piece;
            }
        }
        if ($gross !== null) {
            $rec['gross'] = $gross;
            $rec['budgeted_cons'] = $gross;
        }
        // Budget Per.Price = zCOST PURP (keep from payload when re-mapping)
        $purp = $this->numOrNull($extra['purp'] ?? $extra['budget_per_price'] ?? $m['purp'] ?? null);
        if ($purp !== null && $purp > 0) {
            $rec['purp'] = $purp;
            $rec['budget_per_price'] = $purp;
        }
        $rec['budget_currency'] = $curr !== '' ? $curr : 'INR';
        if ($convr !== null && $convr > 0) {
            $rec['budget_conv_rt'] = $convr;
        }
        if ($budget !== null && $budget > 0) {
            $rec['budget_cost_per_gmt'] = $budget;
            $rec['expected_unit_cost'] = $budget;
        }
        $unit = trim((string) ($m['unit'] ?? $extra['unit'] ?? ''));
        if ($unit !== '' && empty($rec['buom'])) {
            $rec['buom'] = $unit;
        }
        $rec['matched_line_key'] = trim((string) ($m['matched_line_key'] ?? $extra['matched_line_key'] ?? ''));
        $rec['matched_line_no'] = trim((string) ($m['line_no'] ?? $extra['line_no'] ?? ''));
        $rec['manual_match'] = true;
        $rec['needs_manual_match'] = false;
        $rec['family_mismatch'] = false;
        $rec['_zcost_pending'] = false;
        $rec['_editingMatch'] = false;

        // Recompute actual / status like client applyCostLineToRow.
        // TEMPFIN PORATE is already INR — do not × Curr Rate again.
        $porate = $this->numOrNull($rec['porate'] ?? $rec['net_price'] ?? null);
        $cons = $this->numOrNull($rec['consumption'] ?? null);
        if ($cons === null || $cons <= 0) {
            $cons = 1.0;
        }
        $needsFx = !empty($rec['porate_needs_fx']) && empty($rec['porate_already_inr']);
        $rate = ($needsFx && $convr !== null && $convr > 0) ? $convr : 1.0;
        $actual = null;
        if ($porate !== null) {
            $mid = $porate * $rate * $cons;
            $ouom = strtoupper(trim((string) ($rec['ouom'] ?? $rec['unit'] ?? '')));
            $buom = strtoupper(trim((string) ($rec['buom'] ?? '')));
            $mg = strtoupper(trim((string) ($rec['matgroup'] ?? $rec['material_group'] ?? '')));
            $matDesc = strtoupper(trim((string) ($rec['mat_desc'] ?? $rec['material_desc'] ?? $rec['description'] ?? '')));
            $buttonLike = str_contains($mg, 'BUTTON') || str_contains($mg, 'BADGE') || str_contains($mg, 'WASHER')
                || str_contains($mg, 'HOOK') || str_contains($matDesc, 'BUTTON') || str_contains($matDesc, 'BTN')
                || str_contains($matDesc, 'WASHER') || str_contains($matDesc, 'SNAP') || str_contains($matDesc, 'SHANK')
                || str_contains($matDesc, 'BADGE');
            $isGro = ($ouom === 'GRO' || $buom === 'GRO');
            $isEa = ($ouom === 'EA' || $buom === 'EA' || $ouom === 'PCS' || $buom === 'PCS');
            if ($buttonLike && ($isGro || ($isEa && $mid > 1.5))) {
                $actual = round(round($mid, 0) / 144.0, 6);
            } else {
                $actual = round($mid, 6);
            }
            $rec['actual_cost'] = $actual;
            $rec['po_unit_cost'] = $actual;
            $rec['porate_already_inr'] = true;
            $rec['porate_needs_fx'] = false;
        }

        // Same ceiling as workbench statusDisplay / budgetForCompare: prefer Total INR.
        $compareBudget = $this->numOrNull($rec['budget_cost_per_piece'] ?? null);
        if ($compareBudget === null || $compareBudget <= 0) {
            $compareBudget = $budget;
        }
        if ($compareBudget !== null && $compareBudget > 0 && $actual !== null) {
            $rec['variance_pct'] = round((($actual - $compareBudget) / $compareBudget) * 100, 2);
            if ($actual <= $compareBudget + 0.005) {
                $rec['status'] = 'PASS';
                $rec['validation_result'] = 'PASS — manually matched to zCOST line';
                $rec['cost_mismatch'] = false;
            } else {
                $rec['status'] = 'EXCEPTION';
                $rec['validation_result'] = 'NOT VALIDATED — actual cost exceeds Total INR budget';
                $rec['cost_mismatch'] = true;
            }
        } elseif ($compareBudget !== null && $compareBudget > 0) {
            $rec['status'] = 'PASS';
            $rec['validation_result'] = 'PASS — manually matched to zCOST line';
            $rec['cost_mismatch'] = false;
        } else {
            $rec['status'] = 'NEEDS_REVIEW';
            $rec['validation_result'] = 'Matched zCOST line but Total INR / Gross budget is zero — Needs Review';
        }

        $rec['cost_matrix'] = [
            'budget' => $compareBudget,
            'actual' => $actual,
            'status' => $rec['status'],
        ];

        return $rec;
    }

    private function numOrNull(mixed $v): ?float
    {
        if ($v === null || $v === '') {
            return null;
        }
        if (is_string($v)) {
            $v = str_replace([',', ' '], '', $v);
        }
        if (!is_numeric($v)) {
            return null;
        }
        return (float) $v;
    }
}

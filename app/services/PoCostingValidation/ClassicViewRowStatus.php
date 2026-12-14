<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 11/12/2026
 * DESCRIPTION : PHP port of public/js/poSaleCosting/existing-view-cache.js rowStatusOf
 *               (Valid / Need to Review / Mapping Required) for Daily Report + Mapping Required mails.
 *               Keep in sync with the JS — mails must show the same counts as Classic View.
 */
final class ClassicViewRowStatus
{
    private const STOP_TOKENS = [
        'THE', 'AND', 'FOR', 'WITH', 'FROM', 'UWT', 'INR', 'USD', 'EUR', 'GBP',
        'EA', 'PCS', 'PC', 'PKT', 'SET', 'PAIR', 'WS', 'WASTE', 'GROSS', 'NET',
        'TRIM', 'TRIMS', 'PACK', 'PACKING', 'LABEL', 'LABELS', 'TAG', 'TAGS',
        'MATERIAL', 'DESC', 'DESCRIPTION', 'ITEM', 'SIZE', 'COLOUR', 'COLOR',
        'BLACK', 'WHITE', 'ASSORTED', 'NA', 'NIL', 'NULL',
        'SHELL', 'SIDE', 'LOGO', 'NVY', 'NAVY', 'WHT', 'RED', 'BLU', 'GRN',
    ];

    /** @return 'ok'|'review'|'mapping' */
    public static function of(array $r): string
    {
        if (self::isFooter($r)) {
            return 'ok';
        }
        if (self::needsMapping($r) || !self::hasCostingLink($r)) {
            return 'mapping';
        }
        // Server cost-variance verdict wins (PO rate is in PO currency, budget is INR — raw compare can miss it)
        if (strtoupper((string) preg_replace('/\s+/', '_', (string) ($r['status'] ?? ''))) === 'EXCEPTION') {
            return 'review';
        }
        $piece = self::firstNum($r, ['budget_cost_per_piece', 'budget_cost_per_garment']);
        $tot = self::firstNum($r, ['total_inr', 'cost_total_inr', 'budget_inr']);
        $gmt = self::firstNum($r, ['budget_cost_per_gmt', 'expected_unit_cost']);
        $budget = ($piece !== null && $piece > 0) ? $piece
            : (($tot !== null && $tot > 0) ? $tot
            : (($gmt !== null && $gmt > 0) ? $gmt : null));
        $actual = self::firstNum($r, ['actual_cost', 'po_unit_cost', 'porate', 'net_price']);
        if ($budget !== null && $budget > 0 && $actual !== null && $actual > 0) {
            return ($actual > $budget + 0.005) ? 'review' : 'ok';
        }

        $st = strtoupper((string) preg_replace('/\s+/', '_', (string) ($r['status'] ?? '')));
        if ($st === 'PASS' || $st === 'VALID') {
            return 'ok';
        }
        if (in_array($st, ['NEEDS_REVIEW', 'AMBIGUOUS', 'EXCEPTION', 'FAIL'], true)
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

    public static function isFooter(array $r): bool
    {
        if (!empty($r['is_footer']) || !empty($r['_footer'])) {
            return true;
        }
        return strtolower((string) ($r['row_kind'] ?? '')) === 'footer';
    }

    public static function hasCostingLink(array $r): bool
    {
        $matchedKey = self::firstStr($r, ['matched_line_key']);
        $costItem = self::firstStr($r, ['cost_item', 'zcost_item', 'costing_item_no']);
        if (!empty($r['manual_match']) && ($matchedKey !== '' || $costItem !== '' || self::firstStr($r, ['maktx']) !== '')) {
            return true;
        }
        if ($matchedKey !== '' || $costItem !== '') {
            return true;
        }
        return self::firstStr($r, ['costing_quotation_no', 'matched_quotation']) !== '' && self::hasBudget($r);
    }

    public static function needsMapping(array $r): bool
    {
        if (self::poDescMissesCostMatrix($r)) {
            return true;
        }
        if (!self::hasBudget($r) && empty($r['manual_match']) && self::firstStr($r, ['matched_line_key']) === '') {
            $onlyQuote = self::firstStr($r, ['costing_quotation_no', 'matched_quotation']) !== ''
                && self::firstStr($r, ['cost_item', 'zcost_item', 'costing_item_no']) === '';
            if ($onlyQuote || !self::hasCostingLink($r)) {
                return true;
            }
        }
        return !self::hasCostingLink($r);
    }

    private static function hasBudget(array $r): bool
    {
        foreach (['budget_cost_per_gmt', 'budget_cost_per_piece', 'total_inr', 'expected_unit_cost', 'budget_inr'] as $k) {
            if ((self::nVal($r[$k] ?? null) ?? 0) > 0) {
                return true;
            }
        }
        return false;
    }

    private static function normText(string $s): string
    {
        return trim((string) preg_replace('/[^A-Z0-9]+/', ' ', strtoupper($s)));
    }

    private static function poDescMissesCostMatrix(array $r): bool
    {
        if (!empty($r['manual_match'])) {
            return false;
        }
        $po = self::normText(self::firstStr($r, ['mat_desc', 'material_desc', 'description']));
        $cost = self::normText(self::firstStr($r, ['maktx', 'cost_description']));
        if ($po !== '' && $cost !== '' && $po === $cost) {
            return true;
        }
        $poText = implode(' ', [
            (string) ($r['mat_desc'] ?? ''), (string) ($r['material_desc'] ?? ''),
            (string) ($r['description'] ?? ''), (string) ($r['material'] ?? ''),
        ]);
        $costText = implode(' ', [
            (string) ($r['maktx'] ?? ''), (string) ($r['cost_description'] ?? ''),
            (string) ($r['zcost_item'] ?? ''), (string) ($r['cost_item'] ?? ''),
        ]);
        $toks = array_filter(
            explode(' ', self::normText($poText)),
            static fn (string $t): bool => $t !== '' && !in_array($t, self::STOP_TOKENS, true)
                && (strlen($t) >= 5 || preg_match('/\d/', $t) === 1)
        );
        if ($toks === []) {
            return false;
        }
        if (trim($costText) === '') {
            return true;
        }
        $costU = strtoupper($costText);
        foreach ($toks as $t) {
            if (str_contains($costU, $t)) {
                return false;
            }
        }
        return true;
    }

    /** JS `a || b || ''` — skips null and empty strings. */
    private static function firstStr(array $r, array $keys): string
    {
        foreach ($keys as $k) {
            $v = trim((string) ($r[$k] ?? ''));
            if ($v !== '') {
                return $v;
            }
        }
        return '';
    }

    /** JS `nVal(a) ?? nVal(b)` — first value that parses as a number. */
    private static function firstNum(array $r, array $keys): ?float
    {
        foreach ($keys as $k) {
            $n = self::nVal($r[$k] ?? null);
            if ($n !== null) {
                return $n;
            }
        }
        return null;
    }

    private static function nVal(mixed $v): ?float
    {
        if ($v === null || $v === '' || is_bool($v)) {
            return null;
        }
        if (is_string($v)) {
            $v = str_replace(',', '', trim($v));
        }
        return is_numeric($v) ? (float) $v : null;
    }
}

/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Existing View in-memory + session cache (list + validate once per reload)
 *
 * DSA: Hash Map keyed by PO digits — O(1) lookup on row click.
 * Persist to sessionStorage so Exiting page can read without a second validate API.
 */
(function (global) {
    'use strict';

    // v3: list cache must follow Released-only API (po_release_log); bump invalidates stale 60+ caches
    const STORE_KEY = 'eve_validate_cache_v3';
    const LIST_KEY = 'eve_list_cache_v2';
    const memValidate = Object.create(null); // Map: poDigits → payload
    let memList = null; // { rows, matCat, fetchedAt, allPos }

    function digits(v) {
        return String(v || '').replace(/\D/g, '');
    }

    function poKey(po) {
        const d = digits(po);
        return d.replace(/^0+/, '') || d;
    }

    function nVal(v) {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(String(v).replace(/,/g, ''));
        return Number.isFinite(n) ? n : null;
    }

    function isFooterLine(r) {
        if (!r || r.is_footer || r._footer) return true;
        return String(r.row_kind || '').toLowerCase() === 'footer';
    }

    /**
     * Real zCOST link only — same bar as Released PO workbench.
     * Do NOT treat bare maktx / PO description / quotation-only as mapped.
     */
    function hasCostingLink(r) {
        if (!r) return false;
        if (r.manual_match && (
            String(r.matched_line_key || '').trim()
            || String(r.cost_item || r.zcost_item || r.costing_item_no || '').trim()
            || String(r.maktx || '').trim()
        )) {
            return true;
        }
        if (String(r.matched_line_key || '').trim()) return true;
        if (String(r.cost_item || r.zcost_item || r.costing_item_no || '').trim()) return true;
        const quote = String(r.costing_quotation_no || r.matched_quotation || '').trim();
        const hasBudget = nVal(r.budget_cost_per_gmt) > 0
            || nVal(r.budget_cost_per_piece) > 0
            || nVal(r.total_inr) > 0
            || nVal(r.expected_unit_cost) > 0
            || nVal(r.budget_inr) > 0;
        return !!(quote && hasBudget);
    }

    function distinctivePoTokens(text) {
        const stop = new Set([
            'THE', 'AND', 'FOR', 'WITH', 'FROM', 'UWT', 'INR', 'USD', 'EUR', 'GBP',
            'EA', 'PCS', 'PC', 'PKT', 'SET', 'PAIR', 'WS', 'WASTE', 'GROSS', 'NET',
            'TRIM', 'TRIMS', 'PACK', 'PACKING', 'LABEL', 'LABELS', 'TAG', 'TAGS',
            'MATERIAL', 'DESC', 'DESCRIPTION', 'ITEM', 'SIZE', 'COLOUR', 'COLOR',
            'BLACK', 'WHITE', 'ASSORTED', 'NA', 'NIL', 'NULL',
            'SHELL', 'SIDE', 'LOGO', 'NVY', 'NAVY', 'WHT', 'RED', 'BLU', 'GRN',
        ]);
        return String(text || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(/\s+/)
            .filter((t) => t && !stop.has(t) && (t.length >= 5 || /\d/.test(t)));
    }

    function costingMatrixIsPoDescCopy(r) {
        if (!r) return false;
        const po = String(r.mat_desc || r.material_desc || r.description || '')
            .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
        const cost = String(r.maktx || r.cost_description || '')
            .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
        if (!po || !cost) return false;
        return po === cost;
    }

    function poDescMissesCostMatrix(r) {
        if (!r || r.manual_match) return false;
        if (costingMatrixIsPoDescCopy(r)) return true;
        const poText = `${r.mat_desc || ''} ${r.material_desc || ''} ${r.description || ''} ${r.material || ''}`;
        const costText = `${r.maktx || ''} ${r.cost_description || ''} ${r.zcost_item || ''} ${r.cost_item || ''}`;
        const toks = distinctivePoTokens(poText);
        if (!toks.length) return false;
        if (!String(costText).trim()) return true;
        const costU = String(costText).toUpperCase();
        return !toks.some((t) => costU.includes(t));
    }

    function needsMapping(r) {
        if (!r) return false;
        if (poDescMissesCostMatrix(r)) return true;
        const hasBudget = nVal(r.budget_cost_per_gmt) > 0
            || nVal(r.budget_cost_per_piece) > 0
            || nVal(r.total_inr) > 0
            || nVal(r.expected_unit_cost) > 0
            || nVal(r.budget_inr) > 0;
        if (!hasBudget && !r.manual_match && !String(r.matched_line_key || '').trim()) {
            const onlyQuote = String(r.costing_quotation_no || r.matched_quotation || '').trim()
                && !String(r.cost_item || r.zcost_item || r.costing_item_no || '').trim();
            if (onlyQuote || !hasCostingLink(r)) return true;
        }
        if (hasCostingLink(r) && !poDescMissesCostMatrix(r)) return false;
        return true;
    }

    function budgetForCompare(r) {
        if (!r) return null;
        const piece = nVal(r.budget_cost_per_piece) ?? nVal(r.budget_cost_per_garment);
        if (piece !== null && piece > 0) return piece;
        const tot = nVal(r.total_inr) ?? nVal(r.cost_total_inr) ?? nVal(r.budget_inr);
        if (tot !== null && tot > 0) return tot;
        const gmt = nVal(r.budget_cost_per_gmt) ?? nVal(r.expected_unit_cost);
        return (gmt !== null && gmt > 0) ? gmt : null;
    }

    function actualForCompare(r) {
        if (!r) return null;
        return nVal(r.actual_cost) ?? nVal(r.po_unit_cost) ?? nVal(r.porate) ?? nVal(r.net_price);
    }

    /** Per-row status — same buckets as Released PO list / workbench. */
    function rowStatusOf(r) {
        if (isFooterLine(r)) {
            return { key: 'ok', label: 'Valid', cls: 'is-valid' };
        }
        if (needsMapping(r) || !hasCostingLink(r)) {
            return { key: 'mapping', label: 'Mapping Required', cls: 'is-mapping' };
        }
        // Server cost-variance verdict wins: PO rate is in PO currency (USD…) while budget is INR,
        // so the raw actual-vs-budget check below can call an over-limit row "Valid".
        if (String(r.status || '').toUpperCase().replace(/\s+/g, '_') === 'EXCEPTION') {
            return { key: 'review', label: 'Need to Review', cls: 'is-review' };
        }
        const budget = budgetForCompare(r);
        const actual = actualForCompare(r);
        if (budget !== null && budget > 0 && actual !== null && actual > 0) {
            if (actual > budget + 0.005) {
                return { key: 'review', label: 'Need to Review', cls: 'is-review' };
            }
            return { key: 'ok', label: 'Valid', cls: 'is-valid' };
        }
        const st = String(r.status || '').toUpperCase().replace(/\s+/g, '_');
        if (st === 'PASS' || st === 'VALID') {
            return { key: 'ok', label: 'Valid', cls: 'is-valid' };
        }
        if (st === 'NEEDS_REVIEW' || st === 'AMBIGUOUS' || st === 'EXCEPTION' || st === 'FAIL'
            || st.includes('REVIEW') || st.includes('NEED') || st.includes('WARN')) {
            return { key: 'review', label: 'Need to Review', cls: 'is-review' };
        }
        if (/^pass\b/i.test(String(r.validation_result || ''))) {
            return { key: 'ok', label: 'Valid', cls: 'is-valid' };
        }
        const vr = String(r.validation_result || '').toUpperCase();
        if (vr.includes('MAP') || vr.includes('NOT_MATCH') || vr.includes('UNMATCH')) {
            return { key: 'mapping', label: 'Mapping Required', cls: 'is-mapping' };
        }
        return { key: 'review', label: 'Need to Review', cls: 'is-review' };
    }

    function slimPayload(payload) {
        if (!payload || typeof payload !== 'object') return null;
        const records = Array.isArray(payload.records) ? payload.records : [];
        return {
            purchase_order: String(payload.purchase_order || payload.header?.purchase_order || ''),
            header: payload.header || null,
            summary: payload.summary && typeof payload.summary === 'object' ? payload.summary : null,
            approved_status: payload.approved_status || payload.header?.approved_status || 'NotApproved',
            records: records,
            cached_at: Date.now(),
        };
    }

    function countsFromPayload(payload) {
        const records = Array.isArray(payload?.records) ? payload.records : [];
        let mapping = 0;
        let review = 0;
        let pass = 0;
        let detail = 0;
        records.forEach((r) => {
            if (isFooterLine(r)) return;
            detail += 1;
            const st = rowStatusOf(r);
            if (st.key === 'mapping') mapping += 1;
            else if (st.key === 'review') review += 1;
            else pass += 1;
        });
        let status = 'Pending';
        if (!detail) status = 'Mapping Required';
        else if (mapping > 0) status = 'Mapping Required';
        else if (review > 0) status = 'Need to Review';
        else if (pass > 0) status = 'Valid';
        else status = 'Mapping Required';
        return { status, passed: pass, unmatched: review, pending: mapping };
    }

    function statusFromPayload(payload) {
        return countsFromPayload(payload).status;
    }

    function readStore() {
        try {
            const raw = sessionStorage.getItem(STORE_KEY);
            const obj = raw ? JSON.parse(raw) : {};
            return obj && typeof obj === 'object' ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function writeStore(map) {
        try {
            sessionStorage.setItem(STORE_KEY, JSON.stringify(map));
        } catch (_) {
            // Quota exceeded — keep memory only
        }
    }

    function getValidate(po) {
        const key = poKey(po);
        if (!key) return null;
        if (memValidate[key]) return memValidate[key];
        // Also try padded / raw
        const raw = digits(po);
        if (memValidate[raw]) return memValidate[raw];
        const store = readStore();
        const hit = store[key] || store[raw] || null;
        if (hit) {
            memValidate[key] = hit;
            return hit;
        }
        return null;
    }

    function setValidate(po, payload) {
        const key = poKey(po);
        if (!key) return;
        const slim = slimPayload(payload);
        if (!slim) return;
        const rollup = countsFromPayload(slim);
        slim._status = rollup.status;
        slim._passed = rollup.passed;
        slim._exceptions = rollup.unmatched;
        slim._pending = rollup.pending;
        memValidate[key] = slim;
        const store = readStore();
        store[key] = slim;
        writeStore(store);
    }

    function removeValidate(po) {
        const key = poKey(po);
        const raw = digits(po);
        if (key) delete memValidate[key];
        if (raw) delete memValidate[raw];
        const store = readStore();
        let changed = false;
        if (key && store[key]) {
            delete store[key];
            changed = true;
        }
        if (raw && store[raw]) {
            delete store[raw];
            changed = true;
        }
        if (changed) writeStore(store);
    }

    function setValidateMany(results) {
        if (!results || typeof results !== 'object') return;
        Object.keys(results).forEach((poRaw) => {
            const row = results[poRaw];
            const data = row?.data || row;
            if (data && (Array.isArray(data.records) || data.purchase_order)) {
                setValidate(poRaw, data);
            }
        });
    }

    function hasValidate(po) {
        return !!getValidate(po);
    }

    function getStatus(po) {
        const hit = getValidate(po);
        return hit?._status || 'Pending';
    }

    function getCounts(po) {
        const hit = getValidate(po);
        if (!hit) return null;
        if (hit._passed != null || hit._exceptions != null || hit._pending != null) {
            return {
                status: hit._status || 'Pending',
                passed: Number(hit._passed) || 0,
                unmatched: Number(hit._exceptions) || 0,
                pending: Number(hit._pending) || 0,
            };
        }
        return countsFromPayload(hit);
    }

    function setListCache(payload) {
        memList = payload;
        try {
            // List rows only (small) — full validate stays in STORE_KEY
            sessionStorage.setItem(LIST_KEY, JSON.stringify({
                rows: payload.rows || [],
                matCat: payload.matCat || 'all',
                allPos: payload.allPos || [],
                fetchedAt: payload.fetchedAt || Date.now(),
                serverTotal: payload.serverTotal || 0,
            }));
        } catch (_) { /* ignore */ }
    }

    function getListCache() {
        if (memList) return memList;
        try {
            const raw = sessionStorage.getItem(LIST_KEY);
            const obj = raw ? JSON.parse(raw) : null;
            if (obj && Array.isArray(obj.rows)) {
                memList = obj;
                return memList;
            }
        } catch (_) { /* ignore */ }
        return null;
    }

    function clearAll() {
        Object.keys(memValidate).forEach((k) => { delete memValidate[k]; });
        memList = null;
        try {
            sessionStorage.removeItem(STORE_KEY);
            sessionStorage.removeItem(LIST_KEY);
        } catch (_) { /* ignore */ }
    }

    /** Chunk array into batches of size n — for parallel bulk validate. */
    function chunk(arr, size) {
        const out = [];
        const n = Math.max(1, size | 0);
        for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
        return out;
    }

    global.ExistingViewCache = {
        getValidate,
        setValidate,
        removeValidate,
        setValidateMany,
        hasValidate,
        getStatus,
        getCounts,
        setListCache,
        getListCache,
        clearAll,
        chunk,
        poKey,
        statusFromPayload,
        countsFromPayload,
        rowStatusOf,
        hasCostingLink,
        needsMapping,
        digits,
        nVal,
    };
})(window);

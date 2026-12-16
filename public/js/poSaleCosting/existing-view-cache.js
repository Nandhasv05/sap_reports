/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Existing View in-memory + session cache (list + validate once per reload)
 *
 * DSA: Hash Map keyed by PO digits — O(1) lookup on row click.
 * Persist to localStorage so a new Exiting tab can read the list validation without checking SAP again.
 */
(function (global) {
    'use strict';

    // v3: list cache must follow Released-only API (po_release_log); bump invalidates stale 60+ caches
    const STORE_KEY = 'eve_validate_cache_v11';
    const LIST_KEY = 'eve_list_cache_v3';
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

    /** Same 2-decimal amounts the Exiting columns show. */
    function shown2(n) {
        const x = Number(n);
        if (!Number.isFinite(x)) return null;
        return Math.round((Math.abs(x) + 1e-9) * 100) / 100 * (x < 0 ? -1 : 1);
    }

    /** Same Budget Cost Per Garment as the Exiting table: zCOST TOTALINR as-is. */
    function budgetCostPerGarment(r) {
        const direct = [r.budget_inr, r.total_inr, r.cost_total_inr, r.budget_cost_per_piece]
            .map(nVal).find((v) => v !== null && v > 0);
        return direct ?? nVal(r.budget_cost_per_gmt) ?? nVal(r.budget_cost_per_garment)
            ?? nVal(r.expected_unit_cost);
    }

    /** Same Actual PO Rate with Budget Consumption as the Exiting table. */
    function actualRateWithBudgetCons(r) {
        const orderQty = Number(r.tot_poqty || r.order_qty || r.po_qty || 0) || 0;
        const perRate = nVal(r.porate) ?? nVal(r.net_price) ?? 0;
        const lineNet = nVal(r.totvalue) ?? nVal(r.net_value) ?? nVal(r.net_price_amount) ?? nVal(r.so_wise_po_val);
        const totValue = (lineNet !== null && lineNet > 0)
            ? Number(lineNet.toFixed(2))
            : Number((Number(perRate || 0) * Number(orderQty || 0)).toFixed(2));
        const convrRaw = nVal(r.budget_conv_rt) ?? nVal(r.convr);
        const eCurr = convrRaw !== null && convrRaw > 0 ? convrRaw : 1;
        const poQtyForRate = Number(r.tot_poqty || r.po_qty || r.order_qty || orderQty || 0) || 0;
        const rateFromValue = poQtyForRate > 0 ? totValue / poQtyForRate : (Number(perRate) || 0);
        const uomSet = [r.buom, r.ouom, r.unit, r.quoted_uom].map((u) => String(u || '').toUpperCase().trim());
        const rateDiv = uomSet.some((u) => u === 'GRS' || u === 'GRO' || u === 'GR') ? 144
            : (uomSet.some((u) => u === 'YD' || u === 'YDS' || u === 'YARD') ? 0.914 : 1);
        const poRateInr = Number(((rateFromValue / rateDiv) * eCurr).toFixed(4));
        const budgetCons = nVal(r.gross) ?? nVal(r.budgeted_cons);
        return Number((poRateInr * (budgetCons != null ? budgetCons : 0)).toFixed(4));
    }

    /** Per-row status — same rule as the Exiting View badge. */
    function rowStatusOf(r) {
        if (isFooterLine(r)) {
            return { key: 'ok', label: 'Valid', cls: 'is-valid' };
        }
        if (needsMapping(r) || !hasCostingLink(r)) {
            return { key: 'mapping', label: 'Mapping Required', cls: 'is-mapping' };
        }
        const reqBom = nVal(r.ReqBOMQuantity) ?? 0;
        if (!(Number(reqBom) > 0)) {
            return { key: 'review', label: 'Need to Review', cls: 'is-review' };
        }
        const shownActual = shown2(actualRateWithBudgetCons(r));
        const shownBudget = shown2(budgetCostPerGarment(r));
        if (shownBudget != null && shownBudget > 0 && shownActual != null) {
            return shownActual > shownBudget
                ? { key: 'review', label: 'Need to Review', cls: 'is-review' }
                : { key: 'ok', label: 'Valid', cls: 'is-valid' };
        }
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

    function fix2(n) {
        const x = shown2(n);
        if (x == null) return '—';
        return x.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function qtyText(n) {
        const x = Number(n);
        if (!Number.isFinite(x)) return '0';
        return x.toLocaleString('en-IN');
    }

    function rowLabel(r) {
        const itemRaw = String(r.poitem || r.po_item || r.item || '').trim();
        const item = itemRaw.replace(/\D/g, '').replace(/^0+/, '') || itemRaw || '—';
        const so = String(r.salordno || r.sales_order || '').trim();
        const mat = String(r.material || '').trim();
        return `Item ${item}${so ? ` · SO ${so}` : ''}${mat ? ` · ${mat}` : ''}`;
    }

    /** Same sentences as the Exiting status reason, for one cached row. */
    function rowReason(r) {
        const status = rowStatusOf(r);
        const reqBom = nVal(r.ReqBOMQuantity) ?? 0;
        const qtyOk = Number(reqBom) > 0;
        const actual = shown2(actualRateWithBudgetCons(r));
        const budget = shown2(budgetCostPerGarment(r));
        const costKnown = actual != null && budget != null && budget > 0;
        const costOk = costKnown && actual <= budget;
        const actualText = actual != null ? fix2(actual) : '—';
        const budgetText = budget != null ? fix2(budget) : '—';
        let reason = status.label;
        if (status.key === 'mapping') {
            reason = 'Mapping Required because no zCOST costing line is linked.';
        } else if (!qtyOk && costKnown && !costOk) {
            reason = `Need to Review because ReqBOMQuantity is 0, and Actual PO Rate with Budget Consumption ${actualText} is higher than Budget Cost Per Garment ${budgetText}.`;
        } else if (!qtyOk) {
            reason = costKnown
                ? `Need to Review because ReqBOMQuantity is 0. Actual PO Rate with Budget Consumption ${actualText} is not higher than Budget Cost Per Garment ${budgetText}, and ReqBOMQuantity 0 still makes this row Need to Review.`
                : 'Need to Review because ReqBOMQuantity is 0.';
        } else if (costKnown && !costOk) {
            reason = `Need to Review because Actual PO Rate with Budget Consumption ${actualText} is higher than Budget Cost Per Garment ${budgetText}. ReqBOMQuantity ${qtyText(reqBom)} is above 0.`;
        } else if (costKnown) {
            reason = `Valid because ReqBOMQuantity ${qtyText(reqBom)} is above 0, and Actual PO Rate with Budget Consumption ${actualText} is not higher than Budget Cost Per Garment ${budgetText}.`;
        }
        return {
            label: rowLabel(r),
            status,
            reason,
            qtyOk,
            costKnown,
            costOk,
        };
    }

    function plural(n, one, many) {
        return `${qtyText(n)} ${n === 1 ? one : many}`;
    }

    /** Classic list status reason — PO rollup of the same Exiting row checks. */
    function poStatusReason(po) {
        const hit = getValidate(po);
        if (!hit) {
            return {
                title: 'Pending',
                key: 'pending',
                reason: 'This PO is still Pending because validation has not finished.',
                hover: 'Pending because validation has not finished.',
                checks: [],
                rows: [],
            };
        }
        const counts = countsFromPayload(hit);
        const rows = (Array.isArray(hit.records) ? hit.records : [])
            .filter((r) => !isFooterLine(r))
            .map(rowReason);
        const mappingRows = rows.filter((row) => row.status.key === 'mapping');
        const reviewRows = rows.filter((row) => row.status.key === 'review');
        const qtyZeroRows = reviewRows.filter((row) => !row.qtyOk);
        const costHighRows = reviewRows.filter((row) => row.qtyOk && row.costKnown && !row.costOk);
        const validRows = rows.filter((row) => row.status.key === 'ok');
        const key = counts.status === 'Valid' ? 'ok'
            : (counts.status === 'Mapping Required' ? 'mapping'
                : (counts.status === 'Need to Review' ? 'review' : 'pending'));
        let reason = counts.status;
        let hover = counts.status;
        if (key === 'mapping') {
            reason = `Mapping Required because ${plural(mappingRows.length, 'row has', 'rows have')} no zCOST costing line linked. A PO stays Mapping Required while any row is unmapped.`;
            if (reviewRows.length) {
                reason += ` ${plural(reviewRows.length, 'other row is', 'other rows are')} also Need to Review.`;
            }
            hover = reason;
        } else if (key === 'review') {
            const parts = [];
            if (qtyZeroRows.length) parts.push(`${plural(qtyZeroRows.length, 'row has', 'rows have')} ReqBOMQuantity 0`);
            if (costHighRows.length) {
                parts.push(`${plural(costHighRows.length, 'row has', 'rows have')} Actual PO Rate with Budget Consumption higher than Budget Cost Per Garment`);
            }
            const otherReview = reviewRows.length - qtyZeroRows.length - costHighRows.length;
            if (otherReview > 0) parts.push(`${plural(otherReview, 'row needs', 'rows need')} review`);
            const validText = validRows.length
                ? `${plural(validRows.length, 'row is', 'rows are')} Valid.`
                : 'No row is Valid.';
            reason = `Need to Review because ${parts.join(', and ')}. ${validText} A PO stays Need to Review when any row fails.`;
            hover = `Need to Review because ${parts.join(', and ')}.`;
        } else if (key === 'ok') {
            reason = `Valid because all ${plural(rows.length, 'row has', 'rows have')} ReqBOMQuantity above 0, and Actual PO Rate with Budget Consumption is not higher than Budget Cost Per Garment.`;
            hover = reason;
        } else {
            reason = `This PO is ${counts.status}.`;
            hover = reason;
        }
        const focusRows = key === 'mapping' ? mappingRows.concat(reviewRows)
            : (key === 'review' ? reviewRows : rows);
        const checks = [
            {
                label: 'Every row must have a zCOST costing line',
                detail: mappingRows.length
                    ? `${plural(mappingRows.length, 'row is', 'rows are')} Mapping Required`
                    : `All ${plural(rows.length, 'row is', 'rows are')} linked`,
                pass: mappingRows.length === 0,
            },
            {
                label: 'ReqBOMQuantity must be above 0',
                detail: qtyZeroRows.length
                    ? `${plural(qtyZeroRows.length, 'row has', 'rows have')} ReqBOMQuantity 0`
                    : `All ${plural(rows.length - mappingRows.length, 'linked row is', 'linked rows are')} above 0`,
                pass: qtyZeroRows.length === 0,
            },
            {
                label: 'Actual PO Rate with Budget Consumption must not be higher than Budget Cost Per Garment',
                detail: costHighRows.length
                    ? `${plural(costHighRows.length, 'row is', 'rows are')} above Budget Cost Per Garment`
                    : 'No row is above Budget Cost Per Garment',
                pass: costHighRows.length === 0,
            },
        ];
        return {
            title: counts.status,
            key,
            reason,
            hover,
            checks,
            rows: focusRows.map((row) => ({
                label: row.label,
                status: row.status.label,
                reason: row.reason,
            })),
        };
    }

    function readShared(key) {
        try {
            const local = localStorage.getItem(key);
            if (local) return local;
            // Older tabs stored this in sessionStorage. Copy it once so a new tab can read it.
            const session = sessionStorage.getItem(key);
            if (session) {
                try { localStorage.setItem(key, session); } catch (_) { /* quota */ }
                return session;
            }
        } catch (_) { /* ignore */ }
        return null;
    }

    function writeShared(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (_) {
            // Quota exceeded — keep memory only
        }
        try {
            sessionStorage.setItem(key, value);
        } catch (_) { /* ignore */ }
    }

    function removeShared(key) {
        try { localStorage.removeItem(key); } catch (_) { /* ignore */ }
        try { sessionStorage.removeItem(key); } catch (_) { /* ignore */ }
    }

    function readStore() {
        try {
            const raw = readShared(STORE_KEY);
            const obj = raw ? JSON.parse(raw) : {};
            return obj && typeof obj === 'object' ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function writeStore(map) {
        writeShared(STORE_KEY, JSON.stringify(map));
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
        const counts = getCounts(po);
        return counts ? counts.status : 'Pending';
    }

    function getCounts(po) {
        const hit = getValidate(po);
        if (!hit) return null;
        // Recompute from the cached rows so the list follows the current status rule.
        return countsFromPayload(hit);
    }

    function setListCache(payload) {
        memList = payload;
        try {
            // List rows only (small) — full validate stays in STORE_KEY
            writeShared(LIST_KEY, JSON.stringify({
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
            const raw = readShared(LIST_KEY);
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
        removeShared(STORE_KEY);
        removeShared(LIST_KEY);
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
        poStatusReason,
        rowStatusOf,
        hasCostingLink,
        needsMapping,
        digits,
        nVal,
    };
})(window);
    
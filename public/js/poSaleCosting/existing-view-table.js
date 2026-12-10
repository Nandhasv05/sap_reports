/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Existing View — Exiting table column/row/summary builders (standalone)
 */
(function (global) {
    'use strict';

    const COLS = [
        { id: 'pono', label: 'PO Number' },
        { id: 'po_date', label: 'PO Date' },
        { id: 'poitem', label: 'PO Item' },
        { id: 'salordno', label: 'Sale Order' },
        { id: 'quotation', label: 'Quotation' },
        { id: 'style', label: 'FG Material' },
        { id: 'fg_material_desc', label: 'FG Material Description' },
        { id: 'so_qty', label: 'FG Qty', numeric: true },
        { id: 'fg_qty_bom', label: 'FG QTY (as per BOM)', numeric: true },
        { id: 'material', label: 'PO Material' },
        { id: 'mat_desc', label: 'PO Material Description' },
        { id: 'matgroup', label: 'PO Material Group' },
        { id: 'required_qty_bom', label: 'Component Req. Qty (as per BOM)', numeric: true },
        { id: 'consumption', label: 'CONSUMPTION', numeric: true },
        { id: 'total_req_with_cons', label: 'Total Req.Qty', numeric: true },
        { id: 'tot_poqty', label: 'PO QTY', numeric: true },
        { id: 'total_so_qty', label: 'Total SO QTY', numeric: true },
        { id: 'so_wise_qty', label: 'SO Wise QTY', numeric: true },
        { id: 'so_wise_value', label: 'SO Wise PO Value', numeric: true },
        { id: 'ouom', label: 'UOM' },
        { id: 'per_rate', label: 'Per Rate', numeric: true },
        { id: 'totvalue', label: 'Total Value', numeric: true },
        { id: 'po_currency', label: 'PO Currency' },
        { id: 'budgeted_cons', label: 'Budget Consumption', numeric: true },
        { id: 'budget_per_price', label: 'Budget Per.Price', numeric: true },
        { id: 'budget_currency', label: 'Budget Currency' },
        { id: 'budget_conv_rt', label: 'Budget Conv RT', numeric: true },
        { id: 'budget_cost_per_gmt', label: 'Budget Cost Per Garment', numeric: true },
        { id: 'conv', label: 'CONV', numeric: true },
        { id: 'buom', label: 'BUOM' },
        { id: 'porate', label: 'PO Rate', numeric: true },
        { id: 'actual_cost', label: 'Actual cost', numeric: true },
        { id: 'status', label: 'Status' },
    ];

    const STORAGE_KEY = 'eve_hidden_cols_v1';

    const esc = (v) => String(v ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const nVal = (v) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    };

    const money = (n) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return '0.00';
        return x.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    /** Snap near-integers so whole consumptions / qtys do not show floating noise. */
    const snapQty = (n, dig = 4) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return 0;
        const nearest = Math.round(x);
        if (Math.abs(x - nearest) < 0.0005) return nearest;
        const f = 10 ** dig;
        return Math.round(x * f) / f;
    };

    const qty = (n) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return '0';
        const v = snapQty(x, 3);
        if (Math.abs(v - Math.round(v)) < 0.0005) {
            return Math.round(v).toLocaleString('en-IN');
        }
        return v.toLocaleString('en-IN', { maximumFractionDigits: 3 });
    };

    const num = (n, d = 4) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return '—';
        const v = snapQty(x, d);
        if (Math.abs(v - Math.round(v)) < 0.0005) {
            return Math.round(v).toLocaleString('en-IN');
        }
        return v.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    };

    function isPieceTrim(r) {
        const blob = `${r?.matgroup || ''} ${r?.material_group || ''} ${r?.mat_desc || ''} ${r?.material_desc || ''} ${r?.description || ''}`.toUpperCase();
        const uom = String(r?.ouom || r?.buom || r?.unit || '').toUpperCase();
        const pieceUom = !uom || uom === 'EA' || uom === 'PCS' || uom === 'PC' || uom === 'PAIR' || uom === 'SET';
        return pieceUom && /BUTTON|BTN|ZIPPER|ZIP|SNAP|HOOK|EYELET|RIVET|WASHER|BADGE/.test(blob);
    }

    /**
     * PO/TEMPFIN consumption only — never zCOST GROSS/budget dump.
     * Prefer SAP consumption; else ReqBOM ÷ FG_HEAD. Snap whole numbers.
     */
    function resolveConsumption(r, reqBom, fgBom) {
        const locked = !!(r && r.tempfin_cons_locked);
        let cons = nVal(r?.consumption);
        const gross = nVal(r?.gross);
        const budgeted = nVal(r?.budgeted_cons);
        // Reject zCOST GROSS wrongly stored as consumption
        if (cons !== null && cons > 0 && !locked) {
            if (gross !== null && gross > 1.05 && Math.abs(cons - gross) < 0.0001) cons = null;
            else if (budgeted !== null && budgeted > 1.05 && Math.abs(cons - budgeted) < 0.0001
                && gross !== null && Math.abs(budgeted - gross) < 0.0001) cons = null;
        }
        let derived = null;
        if (fgBom > 0 && reqBom > 0) {
            derived = reqBom / fgBom;
        }
        const soQty = nVal(r?.so_qty) ?? nVal(r?.prwise_so_qty) ?? nVal(r?.sale_order_quantity);
        const fromSo = (soQty && soQty > 0 && reqBom > 0) ? (reqBom / soQty) : null;

        // Piece trims (button/zipper EA): consumption should be whole pieces, not 0.00xx / 0.12 shares
        if (isPieceTrim(r) && !locked) {
            const candidates = [cons, derived, fromSo].filter((v) => v !== null && v > 0);
            for (let i = 0; i < candidates.length; i += 1) {
                const v = candidates[i];
                const nearest = Math.round(v);
                if (nearest >= 1 && Math.abs(v - nearest) <= 0.2) {
                    return nearest;
                }
            }
            // Tiny ratio from wrong FG base — never keep 0.0027-style values
            if (derived !== null && derived > 0 && derived < 0.05) {
                if (fromSo !== null && fromSo >= 0.5) return snapQty(fromSo, 4);
                if (cons !== null && cons >= 0.5) return snapQty(cons, 4);
                return 1;
            }
            // Fractional < 1 share (e.g. 0.1291 / 0.8709) is not valid EA button consumption
            if (cons !== null && cons > 0 && cons < 1) {
                if (fromSo !== null && fromSo >= 0.5) return snapQty(fromSo, 4);
                if (derived !== null && derived >= 0.5) return snapQty(derived, 4);
                return Math.max(1, Math.round(cons));
            }
        }
        if (cons !== null && cons > 0) {
            return snapQty(cons, 4);
        }
        if (derived !== null && derived > 0) {
            return snapQty(derived, 4);
        }
        // Never use budgeted_cons / gross as PO consumption
        return 0;
    }

    function resolveTotalReq(reqBom, fgBom, cons) {
        if (reqBom > 0 && fgBom > 0) {
            const derived = snapQty(reqBom / fgBom, 4);
            // If consumption matches BOM ratio, keep exact ReqBOM (avoids 19.998)
            if (Math.abs(derived - cons) < 0.0005) return snapQty(reqBom, 4);
        }
        if (fgBom > 0 && cons > 0) return snapQty(fgBom * cons, 4);
        return snapQty(reqBom, 4);
    }

    function resolveSoWiseQty(orderQty, totalReq, peerSoQty) {
        if (!(peerSoQty > 0) || !(totalReq > 0)) return 0;
        // Never allocate more than Total SO QTY (over-ordered POs used to push SO Wise above Total SO)
        const allocBase = Math.min(Number(orderQty) || 0, peerSoQty);
        return snapQty((allocBase * totalReq) / peerSoQty, 4);
    }

    const dash = (v) => {
        const s = String(v ?? '').trim();
        return s ? esc(s) : '—';
    };

    const fmtDate = (raw) => {
        const s = String(raw || '').trim();
        if (!s) return '';
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) {
            const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
            return `${m[3]}-${months[Number(m[2]) - 1]}-${m[1]}`;
        }
        return s;
    };

    function loadHidden() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            const known = new Set(COLS.map((c) => c.id));
            return Array.isArray(arr) ? arr.filter((id) => known.has(id)) : [];
        } catch (_) {
            return [];
        }
    }

    function saveHidden(ids) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(ids || []));
        } catch (_) { /* ignore */ }
    }

    function statusOf(r) {
        const Cache = window.ExistingViewCache;
        if (Cache && typeof Cache.rowStatusOf === 'function') {
            return Cache.rowStatusOf(r);
        }
        // Fallback if cache script missing — same rules, no bare maktx
        const hasLink = !!(r && (
            r.manual_match
            || String(r.matched_line_key || '').trim()
            || String(r.cost_item || r.zcost_item || r.costing_item_no || '').trim()
        ));
        const st = String(r?.validation_result || r?.status || '').toUpperCase();
        if (!hasLink || st.includes('MAP') || st.includes('NOT_MATCH') || st.includes('UNMATCH')) {
            return { key: 'mapping', label: 'Mapping Required', cls: 'is-mapping' };
        }
        if (st.includes('REVIEW') || st.includes('NEED') || st.includes('FAIL')) {
            return { key: 'review', label: 'Need to Review', cls: 'is-review' };
        }
        return { key: 'ok', label: 'Valid', cls: 'is-valid' };
    }

    function metrics(r, all, poFallback) {
        const peers = Array.isArray(all) ? all : [r];
        const orderQty = Number(r.tot_poqty || r.order_qty || r.po_qty || peers[0]?.tot_poqty || 0) || 0;
        const fgQty = nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0;
        // Prefer real FG_HEAD_QTY — do not silently fall back to SO qty for piece trims (creates 0.00xx cons)
        let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
        if (fgBom === null || fgBom <= 0) {
            fgBom = isPieceTrim(r) ? 0 : fgQty;
        }
        const reqBom = Number(r.reqqty || r.req_bom_quantity || 0) || 0;
        const cons = resolveConsumption(r, reqBom, fgBom || 0);
        const totalReq = resolveTotalReq(reqBom, fgBom || 0, cons);
        const poMat = String(r.material || '').trim();
        const itemPeers = peers.filter((row) => String(row.material || '') === poMat
            || String(row.poitem || row.po_item || '') === String(r.poitem || r.po_item || ''));
        const peerList = itemPeers.length ? itemPeers : peers;
        const peerSoQty = snapQty(peerList.reduce((sum, row) => sum + (Number(row.reqqty || row.req_bom_quantity || 0) || 0), 0), 4);
        const soWiseQty = resolveSoWiseQty(orderQty, totalReq, peerSoQty);
        const perRate = nVal(r.porate) ?? nVal(r.net_price) ?? 0;
        const unitConv = nVal(r.conv) ?? nVal(r.unit_conv) ?? nVal(r.convr) ?? 1;
        // Total Value = SAP NetPriceAmount (same as PO PDF Amount) — never SO-wise × rate
        const lineNet = nVal(r.totvalue) ?? nVal(r.net_value) ?? nVal(r.net_price_amount)
            ?? nVal(r.so_wise_po_val);
        const totValue = (lineNet !== null && lineNet > 0)
            ? Number(lineNet.toFixed(2))
            : Number((Number(perRate || 0) * Number(orderQty || 0)).toFixed(2));
        // SO Wise PO Value = share of PDF line net by Req (sums to NetPriceAmount across peers)
        const soWiseVal = peerSoQty > 0
            ? Number((totValue * (Number(totalReq) || 0) / peerSoQty).toFixed(2))
            : 0;
        const poNumber = String(r.pono || r.purchase_order || r.po_number || poFallback || '').trim();
        const poItem = String(r.poitem || r.po_item || r.item || '').replace(/\D/g, '').replace(/^0+/, '')
            || String(r.poitem || r.po_item || r.item || '').trim();
        const actual = nVal(r.actual_cost) ?? nVal(r.po_unit_cost);
        const budgetGmt = nVal(r.budget_cost_per_gmt) ?? nVal(r.budget_cost_per_garment)
            ?? nVal(r.expected_unit_cost) ?? nVal(r.total_inr);
        return {
            poNumber,
            poDate: r.po_date || r.date || '',
            poItem,
            saleOrder: String(r.salordno || r.sales_order || '').trim(),
            quotation: String(r.quotation || r.quotation_no || '').trim(),
            fgMat: String(r.style || r.fg_material || '').trim(),
            fgMatDesc: String(r.fg_material_desc || r.style_description || r.style || '').trim(),
            fgQty, fgBom, reqBom, cons, totalReq,
            poMat,
            poDesc: String(r.mat_desc || r.material_desc || r.description || r.maktx || '').trim(),
            poGroup: String(r.matgroup || r.material_group || '').trim(),
            poQty: Number(r.tot_poqty || r.po_qty || r.order_qty || orderQty || 0) || 0,
            peerSoQty, soWiseQty, soWiseVal, totValue,
            uom: String(r.ouom || r.unit || r.buom || '').trim(),
            perRate,
            poCurr: String(r.po_currency || r.currency || 'INR').trim() || 'INR',
            budgetCons: nVal(r.gross) ?? nVal(r.budgeted_cons),
            budgetPerPrice: nVal(r.budget_per_price) ?? nVal(r.net),
            budgetCurr: String(r.budget_currency || r.cost_currency || 'INR').trim() || 'INR',
            budgetConvRt: nVal(r.budget_conv_rt) ?? nVal(r.convr),
            budgetTotalInr: budgetGmt,
            unitConv: unitConv || 1,
            buom: String(r.buom || r.quoted_uom || r.ouom || '').trim(),
            poRate: perRate,
            actual,
            status: statusOf(r),
        };
    }

    function buildAsideItems(records) {
        const map = new Map();
        (records || []).forEach((r) => {
            if (String(r.row_kind || '').toLowerCase() === 'footer') return;
            const key = String(r.po_item || r.poitem || r.item || '') || String(r.material || '');
            if (!key) return;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    po_qty: Number(r.tot_poqty || r.po_qty || r.order_qty || 0) || 0,
                    po_rate: Number(r.porate || r.net_price || 0) || 0,
                    bom_qty: 0,
                    costing_rate: 0,
                    costing_rate_n: 0,
                    uom: r.ouom || r.unit || r.buom || 'EA',
                    rows: [],
                });
            }
            const it = map.get(key);
            it.rows.push(r);
            it.bom_qty += Number(r.reqqty || r.req_bom_quantity || 0) || 0;
            const cr = Number(r.budget_cost_per_gmt || r.expected_unit_cost || r.rate || 0);
            if (Number.isFinite(cr) && cr > 0) {
                it.costing_rate += cr;
                it.costing_rate_n += 1;
            }
        });
        return Array.from(map.values()).map((it) => {
            it.avg_costing_rate = it.costing_rate_n ? (it.costing_rate / it.costing_rate_n) : 0;
            it.qty_var = Number((it.po_qty - it.bom_qty).toFixed(3));
            it.qty_var_pct = it.bom_qty ? Number(((it.qty_var / it.bom_qty) * 100).toFixed(2)) : 0;
            return it;
        });
    }

    function headerMetrics(items) {
        let poQty = 0;
        let bomQty = 0;
        let costRate = 0;
        let costN = 0;
        let rateAmt = 0;
        let rateQty = 0;
        let uom = '';
        (items || []).forEach((it) => {
            poQty += Number(it.po_qty) || 0;
            bomQty += Number(it.bom_qty) || 0;
            const cr = Number(it.avg_costing_rate) || 0;
            if (cr > 0) { costRate += cr; costN += 1; }
            const q = Number(it.po_qty) || 0;
            const r = Number(it.po_rate) || 0;
            if (q > 0 && r > 0) { rateAmt += r * q; rateQty += q; }
            if (!uom && it.uom) uom = String(it.uom).trim();
        });
        const poRate = rateQty > 0 ? (rateAmt / rateQty) : 0;
        const avgCost = costN > 0 ? (costRate / costN) : 0;
        const qtyVar = Number((poQty - bomQty).toFixed(3));
        const qtyVarPct = bomQty ? Number(((qtyVar / bomQty) * 100).toFixed(2)) : 0;
        return { poQty, bomQty, qtyVar, qtyVarPct, poRate, avgCost, uom: uom || '—' };
    }

    function footerTotals(rows, all, poFallback) {
        const totals = {
            fgQty: 0, fgBom: 0, compReq: 0, cons: 0, consN: 0,
            totalReq: 0, poQty: 0, soQty: 0, soWiseQty: 0, soWiseVal: 0,
            perRate: 0, perRateN: 0, totValue: 0,
            budgetCons: 0, budgetConsN: 0, budgetPerPrice: 0, budgetPerPriceN: 0,
            budgetConvRt: 0, budgetConvRtN: 0, budgetTotalInr: 0, budgetTotalInrN: 0,
            unitConv: 0, unitConvN: 0, poRate: 0, poRateN: 0, actual: 0, actualN: 0,
            rowCount: 0,
        };
        const seenPoItems = new Set();
        (rows || []).forEach((r) => {
            const m = metrics(r, all, poFallback);
            totals.rowCount += 1;
            totals.fgQty += Number(m.fgQty) || 0;
            totals.fgBom += Number(m.fgBom) || 0;
            totals.compReq += Number(m.reqBom) || 0;
            if (m.cons != null) { totals.cons += Number(m.cons) || 0; totals.consN += 1; }
            totals.totalReq += Number(m.totalReq) || 0;
            totals.soWiseQty += Number(m.soWiseQty) || 0;
            totals.soWiseVal += Number(m.soWiseVal) || 0;
            // PO Qty / Total Value = unique PO items (match PDF), not every SO-split row
            const itemKey = `${m.poItem}|${m.poMat}`;
            if (!seenPoItems.has(itemKey)) {
                seenPoItems.add(itemKey);
                totals.poQty += Number(m.poQty) || 0;
                totals.totValue += Number(m.totValue) || 0;
                if (m.perRate != null) { totals.perRate += Number(m.perRate) || 0; totals.perRateN += 1; }
                if (m.poRate != null) { totals.poRate += Number(m.poRate) || 0; totals.poRateN += 1; }
            }
            // Total SO QTY once per PO item peer-set
            if (!totals._soKeys) totals._soKeys = new Set();
            if (!totals._soKeys.has(itemKey)) {
                totals._soKeys.add(itemKey);
                totals.soQty += Number(m.peerSoQty) || 0;
            }
            if (m.budgetCons != null) { totals.budgetCons += Number(m.budgetCons) || 0; totals.budgetConsN += 1; }
            if (m.budgetPerPrice != null) { totals.budgetPerPrice += Number(m.budgetPerPrice) || 0; totals.budgetPerPriceN += 1; }
            if (m.budgetConvRt != null) { totals.budgetConvRt += Number(m.budgetConvRt) || 0; totals.budgetConvRtN += 1; }
            if (m.budgetTotalInr != null) { totals.budgetTotalInr += Number(m.budgetTotalInr) || 0; totals.budgetTotalInrN += 1; }
            if (m.unitConv != null) { totals.unitConv += Number(m.unitConv) || 0; totals.unitConvN += 1; }
            if (m.actual != null) { totals.actual += Number(m.actual) || 0; totals.actualN += 1; }
        });
        delete totals._soKeys;
        return totals;
    }

    function chargesFromSummary(summary) {
        const s = summary || {};
        const c = (s.charges && typeof s.charges === 'object') ? s.charges : {};
        return {
            other: Number(c.other ?? c.other_charges ?? s.other_charges ?? s.other ?? 0) || 0,
            moq: Number(c.moq ?? c.moq_charges ?? s.moq_charges ?? s.moq ?? 0) || 0,
            freight: Number(c.freight ?? c.freight_charges ?? s.freight_charges ?? s.freight ?? 0) || 0,
            screen: Number(c.screen ?? c.screen_charges ?? s.screen_charges ?? s.screen ?? 0) || 0,
            bank: Number(c.bank ?? c.bank_charges ?? s.bank_charges ?? s.bank ?? 0) || 0,
            sgst: Number(c.sgst ?? s.sgst ?? 0) || 0,
            cgst: Number(c.cgst ?? s.cgst ?? 0) || 0,
            igst: Number(c.igst ?? s.igst ?? 0) || 0,
        };
    }

    function buildHeadHtml(hidden) {
        const hide = new Set(hidden || []);
        const cells = COLS.map((c) => {
            const hid = hide.has(c.id) ? '1' : '0';
            const cls = c.numeric ? 'num' : '';
            return `<th class="${cls}" data-col-id="${c.id}" data-hidden="${hid}">${esc(c.label)}</th>`;
        }).join('');
        return `<tr>${cells}</tr>`;
    }

    function emptyLead(n) {
        return Array.from({ length: n }, () => '<td></td>').join('');
    }

    function buildSummaryHtml(totals, summary) {
        if (!totals || !totals.rowCount) return '';
        const ch = chargesFromSummary(summary);
        const s = summary || {};
        // Prefer SAP PDF document totals (same as Open PDF)
        const docSub = Number(s.document_sub_total ?? s.sub_total ?? 0) || 0;
        const subVal = docSub > 0 ? docSub : Number(totals.totValue || 0);
        const nonTaxCharges = ch.other + ch.moq + ch.freight + ch.screen + ch.bank;
        const taxCharges = ch.sgst + ch.cgst + ch.igst;
        const grandFromApi = Number(s.grand_total ?? 0) || 0;
        const grandVal = grandFromApi > 0
            ? grandFromApi
            : Number((subVal + nonTaxCharges + taxCharges).toFixed(2));
        const lead = emptyLead(6);
        const chargeBtn = (key, amount) => (
            `<button type="button" class="pcw-formula-cell" data-charge="${esc(key)}" data-amount="${Number(amount) || 0}">${money(amount)}</button>`
        );
        const sumCells = (opts = {}) => {
            const show = opts.withNums !== false && !opts.valuesOnly;
            const valOnly = !!opts.valuesOnly;
            const override = opts.valueOverride;
            const subOverride = opts.subOverride;
            const soWiseBase = subOverride != null ? subOverride : subVal;
            const soWise = override != null ? money(override) : ((show || valOnly) ? money(soWiseBase) : '');
            const totBase = subOverride != null ? subOverride : subVal;
            const totAmount = override != null ? override : totBase;
            const totVal = (show || valOnly)
                ? (opts.chargeKey ? chargeBtn(opts.chargeKey, totAmount) : money(totAmount))
                : '';
            return `
                ${lead}
                <td class="num">${show ? qty(totals.fgQty) : ''}</td>
                <td class="num">${show ? qty(totals.fgBom) : ''}</td>
                <td></td><td></td><td></td>
                <td class="num">${show ? qty(totals.compReq) : ''}</td>
                <td class="num">${show && totals.consN ? num(totals.cons / totals.consN, 4) : ''}</td>
                <td class="num">${show ? qty(totals.totalReq) : ''}</td>
                <td class="num">${show ? qty(totals.poQty) : ''}</td>
                <td class="num">${show ? qty(totals.soQty) : ''}</td>
                <td class="num">${show ? qty(totals.soWiseQty) : ''}</td>
                <td class="num">${soWise}</td>
                <td></td>
                <td class="num">${show && totals.perRateN ? num(totals.perRate / totals.perRateN, 4) : ''}</td>
                <td class="num">${totVal}</td>
                <td></td>
                <td class="num">${show && totals.budgetConsN ? num(totals.budgetCons / totals.budgetConsN, 4) : ''}</td>
                <td class="num">${show && totals.budgetPerPriceN ? num(totals.budgetPerPrice / totals.budgetPerPriceN, 4) : ''}</td>
                <td></td>
                <td class="num">${show && totals.budgetConvRtN ? num(totals.budgetConvRt / totals.budgetConvRtN, 4) : ''}</td>
                <td class="num">${show && totals.budgetTotalInrN ? num(totals.budgetTotalInr / totals.budgetTotalInrN, 4) : ''}</td>
                <td class="num">${show && totals.unitConvN ? num(totals.unitConv / totals.unitConvN, 4) : ''}</td>
                <td></td>
                <td class="num">${show && totals.poRateN ? num(totals.poRate / totals.poRateN, 4) : ''}</td>
                <td class="num">${show && totals.actualN ? num(totals.actual / totals.actualN, 4) : ''}</td>
                <td></td>`;
        };
        // Charge / tax amounts sit in TOTAL VALUE only (not SO WISE PO VALUE)
        const chargeRow = (label, key, amount) => {
            const cell = Number(amount) ? chargeBtn(key, amount) : '';
            return `<tr class="eve-sum-row is-charge">
                <th class="eve-sum-label">${esc(label)}</th>
                ${lead}
                <td class="num"></td><td class="num"></td><td></td><td></td><td></td>
                <td class="num"></td><td class="num"></td><td class="num"></td>
                <td class="num"></td><td class="num"></td><td class="num"></td>
                <td class="num"></td><td></td><td class="num"></td>
                <td class="num">${cell}</td><td></td>
                <td class="num"></td><td class="num"></td><td></td>
                <td class="num"></td><td class="num"></td><td class="num"></td>
                <td></td><td class="num"></td><td class="num"></td><td></td>
            </tr>`;
        };
        return `
            <tr class="eve-sum-row is-subtotal"><th class="eve-sum-label">SUB-TOTAL</th>${sumCells({ valuesOnly: true, subOverride: subVal, chargeKey: 'sub_total' })}</tr>
            ${chargeRow('Other Charges', 'other', ch.other)}
            ${chargeRow('MOQ Charges', 'moq', ch.moq)}
            ${chargeRow('Freight Charges', 'freight', ch.freight)}
            ${chargeRow('Screen Charges', 'screen', ch.screen)}
            ${chargeRow('Bank Charges', 'bank', ch.bank)}
            ${chargeRow('SGST', 'sgst', ch.sgst)}
            ${chargeRow('CGST', 'cgst', ch.cgst)}
            ${chargeRow('IGST', 'igst', ch.igst)}
            <tr class="eve-sum-row is-total"><th class="eve-sum-label">TOTAL</th>${sumCells({ valuesOnly: true, valueOverride: grandVal, chargeKey: 'grand_total' })}</tr>`;
    }

    const API_COL_REF = {
        pono: { api: 'PurchaseOrder', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'Purchase order number.' },
        po_date: { api: 'PurchaseOrderDate', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'Purchase order date.' },
        poitem: { api: 'PurchaseOrderItem', source: 'Z_QuotationZCostCom', desc: 'Purchase order item.' },
        salordno: { api: 'SalesOrderReference', source: 'Z_QuotationZCostCom', desc: 'Sales order number.' },
        quotation: { api: 'QuotationNo', source: 'Z_QuotationZCostCom', desc: 'Customer / sales quotation number.' },
        style: { api: 'style', source: 'Z_QuotationZCostCom', desc: 'FG Material / style code from sales order.' },
        fg_material_desc: { api: 'OrderHeaderMaterial / StyleDescription', source: 'Z_QuotationZCostCom', desc: 'FG Material Description.' },
        so_qty: { api: 'SaleOrderQuantity', source: 'Z_QuotationZCostCom', desc: 'Sales order quantity (garment qty).' },
        fg_qty_bom: { api: 'FG_HEAD_QTY', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'FG QTY (BOM) = FG_HEAD_QTY.' },
        material: { api: 'Material', source: 'Z_QuotationZCostCom', desc: 'Material number.' },
        mat_desc: { api: 'MaterialDesc', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO material description.' },
        matgroup: { api: 'MaterialGroup', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO material group.' },
        required_qty_bom: { api: 'ReqBOMQuantity', source: 'Z_QuotationZCostCom', desc: 'Required QTY (BOM).' },
        consumption: { api: 'ReqBOMQuantity / FG_HEAD_QTY', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'CONSUMPTION = Required QTY ÷ FG QTY (BOM).' },
        total_req_with_cons: { api: 'FG_HEAD_QTY × CONSUMPTION', source: 'Derived', desc: 'Total Req.Qty with Consumption.' },
        tot_poqty: { api: 'OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO order quantity.' },
        total_so_qty: { api: 'Σ ReqBOMQuantity', source: 'Z_QuotationZCostCom', desc: 'Total SO QTY = sum of ReqBOMQuantity for this PO item.' },
        so_wise_qty: { api: 'min(OrderQuantity, Total SO QTY) × Total Req ÷ Total SO QTY', source: 'Derived', desc: 'SO Wise QTY allocation of PO qty.' },
        so_wise_value: { api: 'NetPriceAmount × Total Req ÷ Total SO QTY', source: 'Derived from Z_QuotationZCostCom', desc: 'SO Wise PO Value = share of PDF line Amount.' },
        ouom: { api: 'PurchaseOrderQuantityUnit', source: 'Z_QuotationZCostCom', desc: 'PO quantity unit.' },
        per_rate: { api: 'NetPriceAmount / OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO unit rate.' },
        totvalue: { api: 'NetPriceAmount', source: 'Z_QuotationZCostCom / PO PDF', desc: 'Total Value = SAP PO line Amount (same as Open PDF).' },
        po_currency: { api: 'DocumentCurrency', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO document currency.' },
        budgeted_cons: { api: 'GROSS', source: 'ZCOSTI', desc: 'Budget Consumption = zCOST GROSS.' },
        budget_per_price: { api: 'PURP', source: 'ZCOSTI', desc: 'Budget Per.Price = zCOST PURP.' },
        budget_currency: { api: 'CURUNIT', source: 'ZCOSTI', desc: 'Budget Currency.' },
        budget_conv_rt: { api: 'CONVR', source: 'ZCOSTI', desc: 'Budget Conv RT = zCOST CONVR.' },
        budget_cost_per_gmt: { api: 'TOTALINR', source: 'ZCOSTI', desc: 'Budget Cost Per Garment = zCOST TOTALINR.' },
        conv: { api: 'TEMPFIN.CONV / default 1', source: 'TEMPFIN', desc: 'Unit conversion factor.' },
        buom: { api: 'BUOM / PurchaseOrderQuantityUnit', source: 'TEMPFIN / Z_QuotationZCostCom', desc: 'Base / order unit of measure.' },
        porate: { api: 'NetPriceAmount / OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO Rate.' },
        actual_cost: { api: 'PORATE × CONSUMPTION (unit rules)', source: 'Derived', desc: 'Actual Cost from PO rate × consumption.' },
        status: { api: 'Actual ≤ Budget → Valid', source: 'Derived', desc: 'Valid / Need to Review / Mapping Required.' },
    };

    const CHARGE_REF = {
        sub_total: { label: 'SUB-TOTAL', api: 'Σ NetPriceAmount (per PurchaseOrderItem)', source: 'ZI_PurchaseOrderAPI_HUB', desc: 'PDF Sub Total (Excluding Tax) — sum of SAP PO line Amount for all items.' },
        other: { label: 'Other Charges', api: 'to_Cond.OtherCharges', source: 'Z_QuotationZCostCom → ZI_PO_CONDITION_HUB (CondOTHR)', desc: 'PO header Other Charges condition.' },
        moq: { label: 'MOQ Charges', api: 'to_Cond.MOQ', source: 'Z_QuotationZCostCom → ZI_PO_CONDITION_HUB (CondZB00)', desc: 'PO header MOQ Charges condition.' },
        freight: { label: 'Freight Charges', api: 'to_Cond.Freight1 + to_Cond.Freight2', source: 'Z_QuotationZCostCom → ZI_PO_CONDITION_HUB (CondFRB1 / CondFRB2)', desc: 'PO header Freight conditions.' },
        screen: { label: 'Screen Charges', api: 'to_Cond.Screen', source: 'Z_QuotationZCostCom → ZI_PO_CONDITION_HUB (CondZSCI)', desc: 'PO header Screen Charges condition.' },
        bank: { label: 'Bank Charges', api: 'to_Cond.Bank', source: 'Z_QuotationZCostCom → ZI_PO_CONDITION_HUB (CondZBCR)', desc: 'PO header Bank Charges condition.' },
        sgst: { label: 'SGST', api: 'to_GST.sgst', source: 'Z_QuotationZCostCom → ZI_PO_GST_TOTAL', desc: 'State GST total for the PO (same as PDF SGST).' },
        cgst: { label: 'CGST', api: 'to_GST.cgst', source: 'Z_QuotationZCostCom → ZI_PO_GST_TOTAL', desc: 'Central GST total for the PO (same as PDF CGST).' },
        igst: { label: 'IGST', api: 'to_GST.igst', source: 'Z_QuotationZCostCom → ZI_PO_GST_TOTAL', desc: 'Integrated GST total for the PO (same as PDF IGST).' },
        grand_total: { label: 'TOTAL', api: 'Sub Total + to_Cond charges + to_GST (SGST + CGST + IGST)', source: 'ZI_PurchaseOrderAPI_HUB + Z_QuotationZCostCom', desc: 'PDF Total P.O Value.' },
    };

    function explainCharge(key, amount, summary) {
        const meta = CHARGE_REF[key] || { label: key, api: key, source: '—', desc: '' };
        const value = money(amount);
        const steps = [
            { label: 'SAP API column', value: meta.api },
            { label: 'Entity', value: meta.source },
            { label: 'Original value', value },
        ];
        if (key === 'grand_total') {
            const ch = chargesFromSummary(summary);
            const s = summary || {};
            const sub = Number(s.document_sub_total ?? s.sub_total ?? 0) || 0;
            const nonTax = ch.other + ch.moq + ch.freight + ch.screen + ch.bank;
            steps.splice(2, 0,
                { label: 'Sub Total', value: money(sub) },
                { label: 'Charges (Other + MOQ + Freight + Screen + Bank)', value: money(nonTax) },
                { label: 'SGST + CGST + IGST', value: money(ch.sgst + ch.cgst + ch.igst) });
        }
        return {
            title: meta.label,
            desc: meta.desc,
            formula: meta.api,
            example: `Source: ${meta.source}`,
            steps,
            resultLabel: meta.label,
            resultExpr: `= ${value}`,
        };
    }

    function formulaBtn(key, idx, html) {
        return `<button type="button" class="pcw-formula-cell" data-explain="${esc(key)}" data-idx="${idx}">${html}</button>`;
    }

    function explainFor(key, r, all, poFallback) {
        const meta = API_COL_REF[key] || { api: key, source: '—', desc: String(key || '') };
        const m = metrics(r, all, poFallback);
        const shown = {
            pono: m.poNumber,
            po_date: fmtDate(m.poDate) || m.poDate,
            poitem: m.poItem,
            salordno: m.saleOrder,
            quotation: m.quotation,
            style: m.fgMat,
            fg_material_desc: m.fgMatDesc,
            so_qty: qty(m.fgQty),
            fg_qty_bom: qty(m.fgBom),
            material: m.poMat,
            mat_desc: m.poDesc,
            matgroup: m.poGroup,
            required_qty_bom: qty(m.reqBom),
            consumption: num(m.cons, 4),
            total_req_with_cons: qty(m.totalReq),
            tot_poqty: qty(m.poQty),
            total_so_qty: qty(m.peerSoQty),
            so_wise_qty: qty(m.soWiseQty),
            so_wise_value: money(m.soWiseVal),
            ouom: m.uom,
            per_rate: num(m.perRate, 4),
            totvalue: money(m.totValue),
            po_currency: m.poCurr,
            budgeted_cons: m.budgetCons != null ? num(m.budgetCons, 4) : '—',
            budget_per_price: m.budgetPerPrice != null ? num(m.budgetPerPrice, 4) : '—',
            budget_currency: m.budgetCurr,
            budget_conv_rt: m.budgetConvRt != null ? num(m.budgetConvRt, 4) : '—',
            budget_cost_per_gmt: m.budgetTotalInr != null ? num(m.budgetTotalInr, 4) : '—',
            conv: num(m.unitConv, 4),
            buom: m.buom,
            porate: num(m.poRate, 4),
            actual_cost: m.actual != null ? num(m.actual, 4) : '—',
            status: m.status.label,
        };
        const original = shown[key] != null && shown[key] !== '' ? String(shown[key]) : '—';
        const steps = [
            { label: 'SAP API column', value: meta.api },
            { label: 'Entity', value: meta.source },
            { label: 'Original value', value: original },
        ];
        return {
            title: meta.api,
            desc: meta.desc,
            formula: meta.api,
            example: `Source: ${meta.source}`,
            steps,
            resultLabel: meta.api,
            resultExpr: `= ${original}`,
        };
    }

    function buildRowHtml(r, i, all, poFallback, hidden) {
        const m = metrics(r, all, poFallback);
        const hide = new Set(hidden || []);
        const st = m.status;
        const toneCls = st.key === 'ok'
            ? 'is-tone-ok'
            : (st.key === 'mapping' ? 'is-tone-mapping' : 'is-tone-review');
        const badgeCls = st.key === 'ok'
            ? 'is-valid'
            : (st.key === 'mapping' ? 'is-mapping' : 'is-review');
        const cell = (id, html, numeric, extraCls) => {
            const hid = hide.has(id) ? '1' : '0';
            const cls = [numeric ? 'num' : '', extraCls || ''].filter(Boolean).join(' ');
            const body = id === 'status' ? html : formulaBtn(id, i, html);
            return `<td class="${cls}" data-col-id="${id}" data-hidden="${hid}">${body}</td>`;
        };
        const cells = {
            pono: cell('pono', dash(m.poNumber)),
            po_date: cell('po_date', dash(fmtDate(m.poDate) || m.poDate)),
            poitem: cell('poitem', dash(m.poItem)),
            salordno: cell('salordno', dash(m.saleOrder)),
            quotation: cell('quotation', dash(m.quotation)),
            style: cell('style', dash(m.fgMat)),
            fg_material_desc: cell('fg_material_desc', dash(m.fgMatDesc)),
            so_qty: cell('so_qty', qty(m.fgQty), true),
            fg_qty_bom: cell('fg_qty_bom', qty(m.fgBom), true),
            material: cell('material', dash(m.poMat)),
            mat_desc: cell('mat_desc', dash(m.poDesc)),
            matgroup: cell('matgroup', dash(m.poGroup)),
            required_qty_bom: cell('required_qty_bom', qty(m.reqBom), true),
            consumption: cell('consumption', num(m.cons, 4), true),
            total_req_with_cons: cell('total_req_with_cons', qty(m.totalReq), true),
            tot_poqty: cell('tot_poqty', qty(m.poQty), true),
            total_so_qty: cell('total_so_qty', qty(snapQty(m.peerSoQty, 4)), true),
            so_wise_qty: cell('so_wise_qty', qty(m.soWiseQty), true),
            so_wise_value: cell('so_wise_value', money(m.soWiseVal), true),
            ouom: cell('ouom', dash(m.uom)),
            per_rate: cell('per_rate', num(m.perRate, 4), true),
            totvalue: cell('totvalue', money(m.totValue), true),
            po_currency: cell('po_currency', dash(m.poCurr)),
            budgeted_cons: cell('budgeted_cons', m.budgetCons != null ? num(m.budgetCons, 4) : '—', true),
            budget_per_price: cell('budget_per_price', m.budgetPerPrice != null ? num(m.budgetPerPrice, 4) : '—', true),
            budget_currency: cell('budget_currency', dash(m.budgetCurr)),
            budget_conv_rt: cell('budget_conv_rt', m.budgetConvRt != null ? num(m.budgetConvRt, 4) : '—', true),
            budget_cost_per_gmt: cell('budget_cost_per_gmt', m.budgetTotalInr != null ? num(m.budgetTotalInr, 4) : '—', true, toneCls),
            conv: cell('conv', num(m.unitConv, 4), true),
            buom: cell('buom', dash(m.buom)),
            porate: cell('porate', num(m.poRate, 4), true, toneCls),
            actual_cost: cell('actual_cost', m.actual != null ? num(m.actual, 4) : '—', true, toneCls),
            status: cell('status', `<span class="eve-badge ${badgeCls}">${esc(st.label)}</span>`),
        };
        return `<tr class="eve-data-row ${toneCls}" data-row-idx="${i}" data-status="${esc(st.key)}">${COLS.map((c) => cells[c.id] || '').join('')}</tr>`;
    }

    function buildColMenuHtml(hidden) {
        const hide = new Set(hidden || []);
        const shown = COLS.length - hide.size;
        const items = COLS.map((c) => `
            <label class="eve-col-item">
                <input type="checkbox" data-col-id="${esc(c.id)}" ${hide.has(c.id) ? '' : 'checked'}>
                <span>${esc(c.label)}</span>
            </label>
        `).join('');
        return `
            <div class="eve-col-actions">
                <button type="button" class="eve-col-action" data-col-action="select-all" title="Show all columns">Select All</button>
                <span class="eve-col-action-dot" aria-hidden="true">|</span>
                <button type="button" class="eve-col-action" data-col-action="clear-all" title="Hide all columns">Clear All</button>
                <span class="eve-col-count">${shown} of ${COLS.length}</span>
            </div>
            <div class="eve-col-list">${items}</div>
        `;
    }

    function applyHiddenToTable(table, hidden) {
        if (!table) return;
        const hide = new Set(hidden || []);
        table.querySelectorAll('[data-col-id]').forEach((el) => {
            const id = el.getAttribute('data-col-id');
            el.setAttribute('data-hidden', hide.has(id) ? '1' : '0');
        });
    }

    global.ExistingViewTable = {
        COLS,
        loadHidden,
        saveHidden,
        buildAsideItems,
        headerMetrics,
        footerTotals,
        buildHeadHtml,
        buildSummaryHtml,
        buildRowHtml,
        buildColMenuHtml,
        applyHiddenToTable,
        statusOf,
        explainFor,
        explainCharge,
        API_COL_REF,
        CHARGE_REF,
        money,
        qty,
        fmtDate,
    };
})(window);

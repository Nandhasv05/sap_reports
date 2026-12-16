/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Existing View — Exiting table column/row/summary builders (standalone)
 */
(function (global) {
    'use strict';

    // Column order follows data source: PO header → Quotation → SO → COOIS → PO → BOM → CALCULATION → ZCOST → CALCULATION
    // grp = data-source group (header row 1), desc = description (header row 2), label = column name (header row 3)
    const COLS = [
        { id: 'pono', label: 'PO No.', grp: 'hdr', desc: 'PO Number' },
        { id: 'po_date', label: 'PO Date', grp: 'hdr', desc: 'PO Date' },
        { id: 'poitem', label: 'PO Item', grp: 'hdr', desc: 'PO Item' },
        { id: 'quotation', label: 'Quotation', grp: 'quo', desc: 'Quotation Number' },
        { id: 'salordno', label: 'SO No.', grp: 'so', desc: 'Sale Order' },
        { id: 'style', label: 'FG Material', grp: 'so', desc: 'FG Material' },
        { id: 'fg_material_desc', label: 'FG Desc.', grp: 'so', desc: 'FG Material Description' },
        { id: 'so_qty', label: 'SO Qty', numeric: true, grp: 'so', desc: 'FG Qty' },
        { id: 'fg_qty_bom', label: 'SO.Qty with Scrap', numeric: true, grp: 'coois', desc: 'FG QTY with Scrap (as per BOM)' },
        { id: 'material', label: 'PO Material', grp: 'po', desc: 'PO Material' },
        { id: 'mat_desc', label: 'PO Mat. Desc.', grp: 'po', desc: 'PO Material Description' },
        { id: 'matgroup', label: 'Mat. Group', grp: 'po', desc: 'PO Material Group' },
        { id: 'tot_poqty', label: 'PO Qty', numeric: true, grp: 'po', desc: 'PO QTY' },
        { id: 'ouom', label: 'UOM', grp: 'po', desc: 'UOM' },
        { id: 'per_rate', label: 'PO Rate', numeric: true, grp: 'po', desc: 'Per Rate' },
        { id: 'totvalue', label: 'PO Value', numeric: true, grp: 'po', desc: 'Total Value' },
        { id: 'po_currency', label: 'PO Curr.', grp: 'po', desc: 'PO Currency' },
        { id: 'required_qty_bom', label: 'BOM Req. Qty', numeric: true, grp: 'bom', desc: 'Component Req. Qty (as per BOM)' },
        { id: 'consumption', label: 'Consumption', numeric: true, grp: 'calc', desc: 'CONSUMPTION' },
        { id: 'total_req_with_cons', label: 'Total Req. Qty', numeric: true, grp: 'calc', desc: 'Total Req.Qty' },
        { id: 'total_so_qty', label: 'Total SO Qty', numeric: true, grp: 'calc', desc: 'Total SO QTY' },
        { id: 'so_wise_qty', label: 'SO-wise Qty', numeric: true, grp: 'calc', desc: 'SO Wise QTY' },
        { id: 'so_wise_value', label: 'SO-wise Value', numeric: true, grp: 'calc', desc: 'SO Wise PO Value' },
        { id: 'cost_description', label: 'Bud.Mat. Desc.', grp: 'zcost', desc: 'Material Description' },
        { id: 'budgeted_cons', label: 'Bud.Cons.', numeric: true, grp: 'zcost', desc: 'Budget Consumption' },
        { id: 'budget_conv_rt', label: 'Bud.Conv. Rate', numeric: true, grp: 'zcost', desc: 'Budget Conv RT' },
        { id: 'budget_currency', label: 'Bud.Curr.', grp: 'zcost', desc: 'Budget Currency' },
        { id: 'budget_per_price', label: 'Bud.Price', numeric: true, grp: 'zcost', desc: 'Budget Per.Price' },
        { id: 'budget_cost_per_gmt', label: 'Bud.Rate/Garment', numeric: true, grp: 'zcost', desc: 'Budget Cost Per Garment' },
        { id: 'conv', label: 'Conv', numeric: true, grp: 'calc2', desc: 'CONV Factor' },
        { id: 'porate', label: 'Actual PO Rate (INR)', numeric: true, grp: 'calc2', desc: 'Actual PO Rate (INR)' },
        { id: 'porate_budget_conv', label: 'Actual Rate @ Budget Cons.', numeric: true, grp: 'calc2', desc: 'Actual PO Rate with Budget Consumption' },
        { id: 'status', label: 'Status', grp: 'calc2', desc: 'Status' },
    ];

    const GROUP_LABEL = {
        hdr: 'PO HEADER',
        quo: 'QUOTATION',
        so: 'SO DATA',
        coois: 'COOIS',
        po: 'PO DATA',
        bom: 'BOM',
        calc: 'CALCULATION',
        zcost: 'ZCOST',
        calc2: 'CALCULATION',
    };
    const COL_BY_ID = COLS.reduce((m, c) => { m[c.id] = c; return m; }, {});

    const STORAGE_KEY = 'eve_hidden_cols_v1';

    const esc = (v) => String(v ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    // null/'' must stay null — Number(null)===0 would wipe PURP / blank fields
    const nVal = (v) => {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(String(v).replace(/,/g, ''));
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

    /** Fixed 2 decimals, rounded half-up: 5.2565 → 5.26. Underlying value is unchanged. */
    const fix2 = (n) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return '—';
        const cut = Math.round((Math.abs(x) + 1e-9) * 100) / 100 * (x < 0 ? -1 : 1);
        return cut.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    function isPieceTrim(r) {
        const blob = `${r?.matgroup || ''} ${r?.material_group || ''} ${r?.mat_desc || ''} ${r?.material_desc || ''} ${r?.description || ''}`.toUpperCase();
        const uom = String(r?.ouom || r?.buom || r?.unit || '').toUpperCase();
        const pieceUom = !uom || uom === 'EA' || uom === 'PCS' || uom === 'PC' || uom === 'PAIR' || uom === 'SET';
        return pieceUom && /BUTTON|BTN|ZIPPER|ZIP|SNAP|HOOK|EYELET|RIVET|WASHER|BADGE/.test(blob);
    }

    /**
     * PO/TEMPFIN consumption only — never zCOST GROSS/budget dump.
     * Prefer ReqBOM ÷ FG_HEAD; else SAP consumption. Snap whole numbers.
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
        // CONSUMPTION = Component Req. Qty ÷ FG QTY whenever both exist — SAP TEMPFIN value is fallback only
        if (derived !== null && derived > 0) return snapQty(derived, 4);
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

    /**
     * Share of this SO line = its Component Req. Qty ÷ Total SO QTY (Σ Component Req. Qty of the PO item).
     * Must use reqBom, not Total Req.Qty (FG_HEAD × cons = whole-style garments) — mixing them
     * inflated SO Wise values ~36× on size-split POs.
     */
    function soShare(reqBom, peerSoQty) {
        if (!(peerSoQty > 0) || !(reqBom > 0)) return 0;
        return reqBom / peerSoQty;
    }

    /** GRO / GRS = 144 pieces per gross, YD = 0.914 m per yard. Other UOMs keep ReqBOMQuantity. */
    function bomUomFactor(uom) {
        const u = String(uom || '').toUpperCase().trim();
        if (u === 'GRO' || u === 'GRS' || u === 'GR' || u === 'GROSS') return 144;
        if (u === 'YD' || u === 'YDS' || u === 'YARD') return 0.914;
        return 1;
    }

    function componentReqShown(reqBom, uom) {
        const factor = bomUomFactor(uom);
        return snapQty((Number(reqBom) || 0) / (factor || 1), 4);
    }

    /** SO Wise QTY = PO QTY × Component Req. Qty ÷ Total SO QTY (not capped — splits the full PO qty). */
    function resolveSoWiseQty(orderQty, reqBom, peerSoQty) {
        return snapQty((Number(orderQty) || 0) * soShare(reqBom, peerSoQty), 4);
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

    function baseStatusOf(r) {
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

    /** Same 2-decimal amounts the two columns show. */
    const shown2 = (n) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return null;
        return Math.round((Math.abs(x) + 1e-9) * 100) / 100 * (x < 0 ? -1 : 1);
    };

    /** Need to Review when ReqBOMQuantity is 0, or Actual PO Rate with Budget Consumption is above Budget Cost Per Garment. */
    function statusOf(r, all, poFallback) {
        return metrics(r, all || [r], poFallback).status;
    }

    function statusReason(r, all, poFallback) {
        const m = metrics(r, all, poFallback);
        const st = m.status || { key: 'review', label: 'Need to Review' };
        const reqBom = qty(m.reqBom);
        const actual = shown2(m.poRateBudgetConv);
        const budget = shown2(m.budgetTotalInr);
        const actualText = actual != null ? fix2(actual) : '—';
        const budgetText = budget != null ? fix2(budget) : '—';
        const qtyOk = Number(m.reqBom) > 0;
        const costKnown = actual != null && budget != null && budget > 0;
        const costOk = costKnown && actual <= budget;
        const checks = [
            {
                label: 'ReqBOMQuantity must be above 0',
                detail: qtyOk ? `ReqBOMQuantity is ${reqBom}` : 'ReqBOMQuantity is 0',
                pass: qtyOk,
            },
            {
                label: 'Actual PO Rate with Budget Consumption must not be higher than Budget Cost Per Garment',
                detail: costKnown
                    ? `${actualText} ${costOk ? '≤' : '>'} ${budgetText}`
                    : `Actual ${actualText} · Budget ${budgetText}`,
                pass: costOk,
            },
        ];
        let reason = st.label;
        if (st.key === 'mapping') {
            reason = 'This row is Mapping Required because no zCOST costing line is linked.';
        } else if (!qtyOk && costKnown && !costOk) {
            reason = `Need to Review because ReqBOMQuantity is 0, and Actual PO Rate with Budget Consumption ${actualText} is higher than Budget Cost Per Garment ${budgetText}.`;
        } else if (!qtyOk) {
            reason = costKnown
                ? `Need to Review because ReqBOMQuantity is 0. Actual PO Rate with Budget Consumption ${actualText} is not higher than Budget Cost Per Garment ${budgetText}, and ReqBOMQuantity 0 still makes this row Need to Review.`
                : `Need to Review because ReqBOMQuantity is 0.`;
        } else if (costKnown && !costOk) {
            reason = `Need to Review because Actual PO Rate with Budget Consumption ${actualText} is higher than Budget Cost Per Garment ${budgetText}. ReqBOMQuantity ${reqBom} is above 0.`;
        } else if (costKnown) {
            reason = `Valid because ReqBOMQuantity ${reqBom} is above 0, and Actual PO Rate with Budget Consumption ${actualText} is not higher than Budget Cost Per Garment ${budgetText}.`;
        }
        return { title: st.label, key: st.key, reason, checks };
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
        // Component Req. Qty column = ReqBOMQuantity ÷ UOM factor (GRO 144, YD 0.914). Calculations keep the API qty.
        const reqBom = nVal(r.ReqBOMQuantity) ?? 0;
        const uom = String(r.ouom || r.unit || r.buom || '').trim();
        const reqFactor = bomUomFactor(uom);
        const reqBomShown = componentReqShown(reqBom, uom);
        const cons = resolveConsumption(r, reqBom, fgBom || 0);
        const totalReqRaw = resolveTotalReq(reqBom, fgBom || 0, cons);
        // Total Req. Qty uses the same GRO / YD divide as BOM Req. Qty
        const totalReq = componentReqShown(totalReqRaw, uom);
        const poMat = String(r.material || '').trim();
        const itemPeers = peers.filter((row) => String(row.material || '') === poMat
            || String(row.poitem || row.po_item || '') === String(r.poitem || r.po_item || ''));
        const peerList = itemPeers.length ? itemPeers : peers;
        const peerReqOf = (row) => nVal(row.ReqBOMQuantity) ?? nVal(row.reqqty) ?? nVal(row.req_bom_quantity) ?? 0;
        // Share math stays on raw ReqBOMQuantity. The Total SO Qty column uses the same GRO / YD unit as BOM Req. Qty.
        const peerSoQty = snapQty(peerList.reduce((sum, row) => sum + peerReqOf(row), 0), 4);
        const peerSoQtyShown = snapQty(peerList.reduce((sum, row) => {
            const rowUom = String(row.ouom || row.unit || row.buom || uom || '').trim();
            return sum + componentReqShown(peerReqOf(row), rowUom);
        }, 0), 4);
        const soWiseQty = resolveSoWiseQty(orderQty, reqBom, peerSoQty);
        const perRate = nVal(r.porate) ?? nVal(r.net_price) ?? 0;
        // Total Value = SAP NetPriceAmount (same as PO PDF Amount) — never SO-wise × rate
        const lineNet = nVal(r.totvalue) ?? nVal(r.net_value) ?? nVal(r.net_price_amount)
            ?? nVal(r.so_wise_po_val);
        const totValue = (lineNet !== null && lineNet > 0)
            ? Number(lineNet.toFixed(2))
            : Number((Number(perRate || 0) * Number(orderQty || 0)).toFixed(2));
        // SO Wise PO Value = share of PDF line Amount (sums to NetPriceAmount across peers)
        const soWiseVal = Number((totValue * soShare(reqBom, peerSoQty)).toFixed(2));
        const poNumber = String(r.pono || r.purchase_order || r.po_number || poFallback || '').trim();
        const poItem = String(r.poitem || r.po_item || r.item || '').replace(/\D/g, '').replace(/^0+/, '')
            || String(r.poitem || r.po_item || r.item || '').trim();
        const actual = nVal(r.actual_cost) ?? nVal(r.po_unit_cost);
        // Budget Cost Per Garment = zCOST TOTALINR as-is (never TOTALINR ÷ GROSS)
        const directTotal = [r.budget_inr, r.total_inr, r.cost_total_inr, r.budget_cost_per_piece]
            .map(nVal).find((v) => v !== null && v > 0);
        const budgetGmt = directTotal ?? nVal(r.budget_cost_per_gmt) ?? nVal(r.budget_cost_per_garment)
            ?? nVal(r.expected_unit_cost);
        // E.curr (zCOST CONVR) — missing / 0 means no conversion
        const convrRaw = nVal(r.budget_conv_rt) ?? nVal(r.convr);
        const eCurr = convrRaw !== null && convrRaw > 0 ? convrRaw : 1;
        const poQtyForRate = Number(r.tot_poqty || r.po_qty || r.order_qty || orderQty || 0) || 0;
        const rateFromValue = poQtyForRate > 0 ? totValue / poQtyForRate : (Number(perRate) || 0);
        // Unit rule: GRO / GRS = 144 per gross, YD = 0.914 m per yard
        const uomSet = [r.buom, r.ouom, r.unit, r.quoted_uom].map((u) => String(u || '').toUpperCase().trim());
        const rateDiv = uomSet.some((u) => u === 'GRS' || u === 'GRO' || u === 'GR') ? 144
            : (uomSet.some((u) => u === 'YD' || u === 'YDS' || u === 'YARD') ? 0.914 : 1);
        const rateUom = uomSet.find((u) => ['GRS', 'GRO', 'GR', 'YD', 'YDS', 'YARD'].includes(u)) || '';
        const poRateInr = Number(((rateFromValue / rateDiv) * eCurr).toFixed(4));
        const budgetConsForMul = nVal(r.gross) ?? nVal(r.budgeted_cons);
        const poRateBudgetConv = Number((poRateInr * (budgetConsForMul != null ? budgetConsForMul : 0)).toFixed(4));
        const actualInr = actual != null ? Number((actual * eCurr).toFixed(4)) : null;
        const out = {
            eCurr,
            rateFromValue,
            rateDiv,
            rateUom,
            poRateInr,
            poRateBudgetConv,
            actualInr,
            poValue: soWiseVal,
            budgetTotal: budgetGmt != null ? Number((budgetGmt * totalReq).toFixed(2)) : null,
            actualTotal: actualInr != null ? Number((actualInr * soWiseQty).toFixed(2)) : null,
            poNumber,
            poDate: r.po_date || r.date || '',
            poItem,
            saleOrder: String(r.salordno || r.sales_order || '').trim(),
            quotation: String(r.quotation || r.quotation_no || '').trim(),
            fgMat: String(r.style || r.fg_material || '').trim(),
            fgMatDesc: String(r.styleDec || r.fg_material_desc || r.style_description || '').trim(),
            fgQty, fgBom, reqBom, reqFactor, reqBomShown, cons, totalReqRaw, totalReq,
            poMat,
            poDesc: String(r.mat_desc || r.material_desc || r.description || r.maktx || '').trim(),
            poGroup: String(r.matgroup || r.material_group || '').trim(),
            poQty: Number(r.tot_poqty || r.po_qty || r.order_qty || orderQty || 0) || 0,
            peerSoQty, peerSoQtyShown, soWiseQty, soWiseVal, totValue,
            orderQty,
            lineNet,
            peerReqs: peerList.map((row) => peerReqOf(row)),
            peerReqsShown: peerList.map((row) => {
                const rowUom = String(row.ouom || row.unit || row.buom || uom || '').trim();
                return componentReqShown(peerReqOf(row), rowUom);
            }),
            sapCons: nVal(r.consumption),
            uom,
            perRate,
            poCurr: String(r.po_currency || r.currency || 'INR').trim() || 'INR',
            costDesc: String(r.cost_description || r.maktx || r.budget_material_description || '').trim(),
            budgetCons: nVal(r.gross) ?? nVal(r.budgeted_cons),
            // Budget Per.Price = zCOST PURP (never invent 0 from Number(null))
            budgetPerPrice: nVal(r.budget_per_price) ?? nVal(r.purp) ?? nVal(r.PURP),
            budgetCurr: String(r.budget_currency || r.cost_currency || 'INR').trim() || 'INR',
            budgetConvRt: nVal(r.budget_conv_rt) ?? nVal(r.convr),
            budgetTotalInr: budgetGmt,
            buom: String(r.buom || r.quoted_uom || r.ouom || '').trim(),
            poRate: perRate,
            actual,
            status: baseStatusOf(r),
        };
        out.isMapping = out.status && out.status.key === 'mapping';
        // Mapping Required: no zCOST line is linked, so every costing-derived value is 0
        if (out.isMapping) {
            out.budgetCons = 0;
            out.budgetPerPrice = 0;
            out.budgetConvRt = 0;
            out.budgetTotalInr = 0;
            out.poRateInr = 0;
            out.poRateBudgetConv = 0;
            out.actualInr = 0;
            out.budgetTotal = 0;
            out.actualTotal = 0;
        } else if (!(Number(out.reqBom) > 0)) {
            out.status = { key: 'review', label: 'Need to Review', cls: 'is-review' };
        } else {
            const shownActual = shown2(out.poRateBudgetConv);
            const shownBudget = shown2(out.budgetTotalInr);
            if (shownBudget != null && shownBudget > 0 && shownActual != null) {
                out.status = shownActual > shownBudget
                    ? { key: 'review', label: 'Need to Review', cls: 'is-review' }
                    : { key: 'ok', label: 'Valid', cls: 'is-valid' };
            }
        }
        return out;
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
            const reqRaw = nVal(r.ReqBOMQuantity) ?? nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
            it.bom_qty += componentReqShown(reqRaw, r.ouom || r.unit || r.buom || it.uom);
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
        let costRate = 0; // Σ (item costing rate × item PO qty) — qty-weighted
        let costQty = 0;
        let rateAmt = 0;
        let rateQty = 0;
        let uom = '';
        (items || []).forEach((it) => {
            poQty += Number(it.po_qty) || 0;
            bomQty += Number(it.bom_qty) || 0;
            const cr = Number(it.avg_costing_rate) || 0;
            const itemQty = Number(it.po_qty) || 0;
            if (cr > 0 && itemQty > 0) { costRate += cr * itemQty; costQty += itemQty; }
            const q = Number(it.po_qty) || 0;
            const r = Number(it.po_rate) || 0;
            if (q > 0 && r > 0) { rateAmt += r * q; rateQty += q; }
            if (!uom && it.uom) uom = String(it.uom).trim();
        });
        const poRate = rateQty > 0 ? (rateAmt / rateQty) : 0;
        const avgCost = costQty > 0 ? (costRate / costQty) : 0;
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
            poRate: 0, poRateN: 0, actual: 0, actualN: 0,
            poRateInr: 0, poRateInrN: 0, poRateBudgetConv: 0, poRateBudgetConvN: 0, actualInr: 0, actualInrN: 0,
            budgetTotal: 0, budgetTotalN: 0, actualTotal: 0, actualTotalN: 0,
            rowCount: 0,
        };
        const seenPoItems = new Set();
        (rows || []).forEach((r) => {
            const m = metrics(r, all, poFallback);
            totals.rowCount += 1;
            totals.fgQty += Number(m.fgQty) || 0;
            totals.fgBom += Number(m.fgBom) || 0;
            totals.compReq += Number(m.reqBomShown) || 0;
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
                totals.soQty += Number(m.peerSoQtyShown) || 0;
            }
            if (!m.isMapping && m.budgetCons != null) { totals.budgetCons += Number(m.budgetCons) || 0; totals.budgetConsN += 1; }
            if (!m.isMapping && m.budgetPerPrice != null) { totals.budgetPerPrice += Number(m.budgetPerPrice) || 0; totals.budgetPerPriceN += 1; }
            if (!m.isMapping && m.budgetConvRt != null) { totals.budgetConvRt += Number(m.budgetConvRt) || 0; totals.budgetConvRtN += 1; }
            if (!m.isMapping && m.budgetTotalInr != null) { totals.budgetTotalInr += Number(m.budgetTotalInr) || 0; totals.budgetTotalInrN += 1; }
            if (m.actual != null) { totals.actual += Number(m.actual) || 0; totals.actualN += 1; }
            if (!m.isMapping && m.poRateInr != null) { totals.poRateInr += Number(m.poRateInr) || 0; totals.poRateInrN += 1; }
            if (!m.isMapping && m.poRateBudgetConv != null) { totals.poRateBudgetConv += Number(m.poRateBudgetConv) || 0; totals.poRateBudgetConvN += 1; }
            if (!m.isMapping && m.actualInr != null) { totals.actualInr += Number(m.actualInr) || 0; totals.actualInrN += 1; }
            if (!m.isMapping && m.budgetTotal != null) { totals.budgetTotal += Number(m.budgetTotal) || 0; totals.budgetTotalN += 1; }
            if (!m.isMapping && m.actualTotal != null) { totals.actualTotal += Number(m.actualTotal) || 0; totals.actualTotalN += 1; }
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

    /**
     * Three header rows: 1) Data Source (grouped, colspan)  2) Description  3) Column Name.
     * Group colspan counts only visible columns; a fully hidden group is dropped.
     */
    function buildHeadHtml(hidden) {
        const hide = new Set(hidden || []);
        const groups = [];
        COLS.forEach((c) => {
            const last = groups[groups.length - 1];
            if (last && last.grp === c.grp) last.cols.push(c);
            else groups.push({ grp: c.grp, cols: [c] });
        });
        const groupCells = groups.map((g) => {
            const visible = g.cols.filter((c) => !hide.has(c.id)).length;
            if (!visible) return '';
            return `<th class="eve-grp eve-grp-${esc(g.grp)}" colspan="${visible}" data-grp="${esc(g.grp)}">${esc(GROUP_LABEL[g.grp] || g.grp)}</th>`;
        }).join('');
        // Short name is the header. The full description shows in the hover tooltip.
        const th = (c, text, rowCls) => {
            const hid = hide.has(c.id) ? '1' : '0';
            const cls = [c.numeric ? 'num' : '', rowCls, `eve-grp-${c.grp}`].filter(Boolean).join(' ');
            const tip = c.desc || c.label;
            return `<th class="${cls}" data-col-id="${c.id}" data-hidden="${hid}" data-col-tip="${esc(tip)}" aria-label="${esc(text)}. ${esc(tip)}">${esc(text)}</th>`;
        };
        const nameCells = COLS.map((c) => th(c, c.label, 'eve-head-name')).join('');
        return `<tr class="eve-head-group">${groupCells}</tr>`
            + `<tr class="eve-head-names">${nameCells}</tr>`;
    }

    // Charge rows under SUB-TOTAL stay collapsed until the SUB-TOTAL accordion is opened (kept across re-renders)
    let chargesOpen = false;

    function subtotalToggleHtml(cls) {
        return `<button type="button" class="${cls}" aria-expanded="${chargesOpen}" title="Show / hide charges">
            <span class="${cls}-chev" aria-hidden="true">▸</span>SUB-TOTAL</button>`;
    }

    document.addEventListener('click', (e) => {
        const btn = e.target.closest && e.target.closest('.eve-sum-toggle');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        chargesOpen = !chargesOpen;
        const table = btn.closest('table');
        if (!table) return;
        table.querySelectorAll('tr.eve-sum-row.is-charge').forEach((tr) => { tr.hidden = !chargesOpen; });
        table.querySelectorAll('tr.eve-sum-row.is-subtotal').forEach((tr) => tr.classList.toggle('is-open', chargesOpen));
        table.querySelectorAll('.eve-sum-toggle').forEach((b) => b.setAttribute('aria-expanded', String(chargesOpen)));
    });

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
        // Cells are placed by column id (first column is the row label <th>), so column order can change freely
        const rowCells = (values) => COLS.slice(1).map((c) => (
            `<td class="${c.numeric ? 'num' : ''}" data-col-id="${c.id}">${values[c.id] ?? ''}</td>`
        )).join('');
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
            const avg = (n, total, dig = 4) => (show && n ? num(total / n, dig) : '');
            return rowCells({
                so_qty: show ? qty(totals.fgQty) : '',
                fg_qty_bom: show ? qty(totals.fgBom) : '',
                required_qty_bom: show ? qty(totals.compReq) : '',
                consumption: avg(totals.consN, totals.cons),
                total_req_with_cons: show ? qty(totals.totalReq) : '',
                tot_poqty: show ? qty(totals.poQty) : '',
                total_so_qty: show ? qty(totals.soQty) : '',
                so_wise_qty: show ? qty(totals.soWiseQty) : '',
                so_wise_value: soWise,
                per_rate: avg(totals.perRateN, totals.perRate),
                totvalue: totVal,
                budgeted_cons: avg(totals.budgetConsN, totals.budgetCons),
                budget_per_price: show && totals.budgetPerPriceN ? fix2(totals.budgetPerPrice / totals.budgetPerPriceN) : '',
                budget_conv_rt: avg(totals.budgetConvRtN, totals.budgetConvRt),
                budget_cost_per_gmt: show && totals.budgetTotalInrN ? fix2(totals.budgetTotalInr / totals.budgetTotalInrN) : '',
                conv: show ? '1' : '',
                porate: avg(totals.poRateN, totals.poRate),
                actual_cost: show && totals.actualN ? fix2(totals.actual / totals.actualN) : '',
                porate_budget_conv: show && totals.poRateBudgetConvN ? fix2(totals.poRateBudgetConv / totals.poRateBudgetConvN) : '',
                actual_cost_inr: show && totals.actualInrN ? fix2(totals.actualInr / totals.actualInrN) : '',
                po_value: soWise,
                budget_total: show && totals.budgetTotalN ? money(totals.budgetTotal) : '',
                actual_total: show && totals.actualTotalN ? money(totals.actualTotal) : '',
            });
        };
        // Charge / tax amounts sit in TOTAL VALUE only (not SO WISE PO VALUE)
        const chargeRow = (label, key, amount) => {
            const cell = Number(amount) ? chargeBtn(key, amount) : '';
            return `<tr class="eve-sum-row is-charge"${chargesOpen ? '' : ' hidden'}>
                <th class="eve-sum-label">${esc(label)}</th>
                ${rowCells({ totvalue: cell })}
            </tr>`;
        };
        return `
            <tr class="eve-sum-row is-subtotal${chargesOpen ? ' is-open' : ''}"><th class="eve-sum-label">${subtotalToggleHtml('eve-sum-toggle')}</th>${sumCells({ valuesOnly: true, subOverride: subVal, chargeKey: 'sub_total' })}</tr>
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
        fg_material_desc: { api: 'styleDec', source: 'Z_QuotationZCostCom', desc: 'FG Material Description = styleDec.' },
        so_qty: { api: 'SaleOrderQuantity', source: 'Z_QuotationZCostCom', desc: 'Sales order quantity (garment qty).' },
        fg_qty_bom: { api: 'FG_HEAD_QTY', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'FG QTY (BOM) = FG_HEAD_QTY.' },
        material: { api: 'Material', source: 'Z_QuotationZCostCom', desc: 'Material number.' },
        mat_desc: { api: 'MaterialDesc', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO material description.' },
        matgroup: { api: 'MaterialGroup', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO material group.' },
        required_qty_bom: { api: 'ReqBOMQuantity', source: 'Z_QuotationZCostCom', desc: 'Component Req. Qty = ReqBOMQuantity ÷ 144 when UOM is GRO, ÷ 0.914 when UOM is YD.' },
        consumption: { api: 'ReqBOMQuantity / FG_HEAD_QTY', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'CONSUMPTION = Required QTY ÷ FG QTY (BOM).' },
        total_req_with_cons: { api: 'FG_HEAD_QTY × CONSUMPTION', source: 'Derived', desc: 'Total Req.Qty = SO.Qty with Scrap × Consumption ÷ 144 when UOM is GRO, ÷ 0.914 when UOM is YD.' },
        tot_poqty: { api: 'OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO order quantity.' },
        total_so_qty: { api: 'Σ ReqBOMQuantity', source: 'Z_QuotationZCostCom', desc: 'Total SO QTY = sum of BOM Req. Qty for this PO item, ÷ 144 when UOM is GRO, ÷ 0.914 when UOM is YD.' },
        so_wise_qty: { api: 'OrderQuantity × ReqBOMQuantity ÷ Σ ReqBOMQuantity', source: 'Derived', desc: 'SO Wise QTY allocation of PO qty.' },
        so_wise_value: { api: 'NetPriceAmount × ReqBOMQuantity ÷ Σ ReqBOMQuantity', source: 'Derived from Z_QuotationZCostCom', desc: 'SO Wise PO Value = share of PDF line Amount.' },
        ouom: { api: 'PurchaseOrderQuantityUnit', source: 'Z_QuotationZCostCom', desc: 'PO quantity unit.' },
        per_rate: { api: 'NetPriceAmount / OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO unit rate.' },
        totvalue: { api: 'NetPriceAmount', source: 'Z_QuotationZCostCom / PO PDF', desc: 'Total Value = SAP PO line Amount (same as Open PDF).' },
        po_currency: { api: 'DocumentCurrency', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO document currency.' },
        cost_description: { api: 'MaterialDescription (zCOST line)', source: 'ZCOSTI', desc: 'Budget Material Description = description of the matched zCOST costing line.' },
        budgeted_cons: { api: 'GROSS', source: 'ZCOSTI', desc: 'Budget Consumption = zCOST GROSS.' },
        budget_per_price: { api: 'PURP', source: 'ZCOSTI', desc: 'Budget Per.Price = zCOST PURP.' },
        budget_currency: { api: 'CURUNIT', source: 'ZCOSTI', desc: 'Budget Currency.' },
        budget_conv_rt: { api: 'CONVR', source: 'ZCOSTI', desc: 'Budget Conv RT = zCOST CONVR.' },
        budget_cost_per_gmt: { api: 'TOTALINR', source: 'ZCOSTI', desc: 'Budget Cost Per Garment = zCOST TOTALINR.' },
        conv: { api: '1', source: 'Fixed', desc: 'CONV is always 1.' },
        porate: { api: 'NetPriceAmount / OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO Rate.' },
        actual_cost: { api: 'PO Rate ÷ PO QTY (unit rules)', source: 'Derived', desc: 'Actual Cost = PO Rate (Total Value) ÷ PO QTY; GRO / GRS also ÷ 144.' },
        porate_budget_conv: { api: 'Actual PO Rate × Budget Consumption', source: 'Derived', desc: 'Actual PO Rate with Budget Consumption = Actual PO Rate × Budget Consumption.' },
        actual_cost_inr: { api: 'Actual cost × CONVR', source: 'Derived (ZCOSTI CONVR)', desc: 'Actual Cost in INR = Actual Cost × E.curr (CONVR).' },
        po_value: { api: 'NetPriceAmount × ReqBOMQuantity ÷ Σ ReqBOMQuantity', source: 'Derived from Z_QuotationZCostCom', desc: 'PO Value = SO Wise PO Value (share of PO line Amount for this sale order).' },
        budget_total: { api: 'TOTALINR × Total Req.Qty', source: 'Derived (ZCOSTI + BOM)', desc: 'Budget = Budget Cost Per Garment × Total Req.Qty.' },
        actual_total: { api: 'Actual cost × CONVR × SO Wise QTY', source: 'Derived (PO + ZCOSTI)', desc: 'Actual Total = Actual Cost (INR) × SO Wise QTY.' },
        status: { api: 'ReqBOMQuantity > 0 and Actual PO Rate with Budget Consumption ≤ Budget Cost Per Garment → Valid', source: 'Derived', desc: 'Need to Review when ReqBOMQuantity is 0, or when Actual PO Rate with Budget Consumption is above Budget Cost Per Garment.' },
    };

    /** Derived cells: formula written with the table's own column headers. */
    const UI_COL_REF = {
        required_qty_bom: 'ReqBOMQuantity ÷ 144 (GRO) · ÷ 0.914 (YD)',
        consumption: 'BOM Req. Qty ÷ SO.Qty with Scrap',
        total_req_with_cons: 'SO.Qty with Scrap × Consumption ÷ 144 (GRO) · ÷ 0.914 (YD)',
        total_so_qty: 'Σ BOM Req. Qty for this PO Item ÷ 144 (GRO) · ÷ 0.914 (YD)',
        so_wise_qty: 'PO Qty × BOM Req. Qty ÷ Total SO Qty',
        so_wise_value: 'PO Value × BOM Req. Qty ÷ Total SO Qty',
        per_rate: 'PO Value ÷ PO Qty',
        porate: 'PO Value ÷ PO Qty',
        budget_cost_per_gmt: 'zCOST Total in INR (direct value, no calculation)',
        actual_cost: 'PO Rate ÷ PO Qty  (PO Value ÷ PO Qty; ÷ 144 when UOM is GRO / GRS)',
        porate_budget_conv: 'Actual PO Rate (INR) × Bud.Cons.',
        actual_cost_inr: 'Actual Cost × E.curr (CONVR)',
        po_value: 'PO Value × BOM Req. Qty ÷ Total SO Qty',
        budget_total: 'Bud.Rate/Garment × Total Req. Qty',
        actual_total: 'Actual Cost (INR) × SO-wise Qty',
        status: 'ReqBOMQuantity 0 → Need to Review. Actual Rate @ Budget Cons. ≤ Bud.Rate/Garment → Valid',
    };

    const CHARGE_UI_REF = {
        sub_total: 'Σ PO Value (each PO Item)',
        grand_total: 'SUB-TOTAL + Other + MOQ + Freight + Screen + Bank Charges + SGST + CGST + IGST',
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

    function explainCharge(key, amount, summary, records, poFallback) {
        const meta = CHARGE_REF[key] || { label: key, api: key, source: '—', desc: '' };
        const value = money(amount);
        const ui = CHARGE_UI_REF[key];
        const steps = ui
            ? [{ label: 'UI columns', value: ui }]
            : [{ label: 'SAP API column', value: meta.api }, { label: 'Entity', value: meta.source }];
        let expr = '';
        if (key === 'grand_total') {
            const ch = chargesFromSummary(summary);
            const s = summary || {};
            const sub = Number(s.document_sub_total ?? s.sub_total ?? 0) || 0;
            const parts = [['Sub Total', sub], ['Other', ch.other], ['MOQ', ch.moq], ['Freight', ch.freight],
                ['Screen', ch.screen], ['Bank', ch.bank], ['SGST', ch.sgst], ['CGST', ch.cgst], ['IGST', ch.igst]];
            parts.forEach(([label, v]) => steps.push({ label, value: money(v) }));
            const nonZero = parts.filter(([label, v]) => label === 'Sub Total' || Math.abs(v) > 0.004);
            expr = nonZero.map(([, v]) => money(v)).join(' + ');
        } else if (key === 'sub_total') {
            const rows = (records || []).filter((r) => String(r.row_kind || '').toLowerCase() !== 'footer');
            const seen = new Set();
            const items = [];
            rows.forEach((r) => {
                const mm = metrics(r, rows, poFallback);
                const k = `${mm.poItem}|${mm.poMat}`;
                if (seen.has(k)) return;
                seen.add(k);
                items.push(mm);
            });
            items.forEach((mm) => steps.push({ label: `Item ${mm.poItem || '—'} ${mm.poMat || ''}`.trim(), value: money(mm.totValue) }));
            if (items.length > 1) expr = items.map((mm) => money(mm.totValue)).join(' + ');
            else steps.push({ label: 'Single PO item', value: 'SUB-TOTAL = that item\'s Total Value' });
        } else {
            steps.push({ label: 'Original value', value });
        }
        if (expr) steps.push({ label: 'Formula with values', value: expr });
        return {
            title: meta.label,
            desc: meta.desc,
            formula: ui || meta.api,
            formulaLabel: ui ? 'UI COLUMNS' : 'SAP API COLUMN',
            example: `Source: ${meta.source}`,
            steps,
            resultLabel: meta.label,
            resultExpr: expr ? `= ${expr} = ${value}` : `= ${value}`,
        };
    }

    let zcostBaseUrl = 'zcost';
    function setZcostUrl(url) {
        const u = String(url || '').trim();
        if (u) zcostBaseUrl = u;
    }

    /** Sales Costing Sheet (zCOST) in view mode for a quotation number + item. */
    function zcostViewUrl(quote, itemNo) {
        const raw = String(quote ?? '').trim();
        const q = (raw.match(/\d+/) || [''])[0];
        if (!q) return '';
        const digits = String(itemNo ?? '').replace(/\D/g, '');
        const posnr = digits ? digits.padStart(6, '0').slice(-6) : '000010';
        try {
            const u = new URL(zcostBaseUrl, window.location.href);
            u.searchParams.set('vbeln', q);
            u.searchParams.set('posnr', posnr);
            u.searchParams.set('view', '1');
            return u.href;
        } catch (err) {
            return `zcost?vbeln=${encodeURIComponent(q)}&posnr=${encodeURIComponent(posnr)}&view=1`;
        }
    }

    function quotationLinkHtml(quote, itemNo) {
        const q = String(quote ?? '').trim();
        const href = zcostViewUrl(q, itemNo);
        if (!q || !href) return '—';
        return `<a class="pcw-quote-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="Open Sales Costing Sheet">${esc(q)}</a>`;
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
            required_qty_bom: qty(m.reqBomShown),
            consumption: num(m.cons, 4),
            total_req_with_cons: qty(m.totalReq),
            tot_poqty: qty(m.poQty),
            total_so_qty: qty(m.peerSoQtyShown),
            so_wise_qty: qty(m.soWiseQty),
            so_wise_value: money(m.soWiseVal),
            ouom: m.uom,
            per_rate: num(m.perRate, 4),
            totvalue: money(m.totValue),
            po_currency: m.poCurr,
            cost_description: m.costDesc || '—',
            budgeted_cons: m.budgetCons != null ? num(m.budgetCons, 4) : '—',
            budget_per_price: m.budgetPerPrice != null ? fix2(m.budgetPerPrice) : '—',
            budget_currency: m.budgetCurr,
            budget_conv_rt: m.budgetConvRt != null ? num(m.budgetConvRt, 4) : '—',
            budget_cost_per_gmt: m.budgetTotalInr != null ? fix2(m.budgetTotalInr) : '—',
            conv: '1',
            porate: num(m.poRate, 4),
            actual_cost: m.actual != null ? fix2(m.actual) : '—',
            porate_budget_conv: fix2(m.poRateBudgetConv),
            actual_cost_inr: m.actualInr != null ? fix2(m.actualInr) : '—',
            po_value: money(m.poValue),
            budget_total: m.budgetTotal != null ? money(m.budgetTotal) : '—',
            actual_total: m.actualTotal != null ? money(m.actualTotal) : '—',
            status: m.status.label,
        };
        const original = shown[key] != null && shown[key] !== '' ? String(shown[key]) : '—';
        const calc = calcFor(key, m, original);
        const ui = UI_COL_REF[key];
        const colLabel = (COLS.find((c) => c.id === key) || {}).label || meta.api;
        const steps = ui
            ? [{ label: 'UI columns', value: ui }, ...calc.inputs]
            : [{ label: 'SAP API column', value: meta.api }, { label: 'Entity', value: meta.source }, ...calc.inputs];
        if (calc.expr) steps.push({ label: 'Formula with values', value: calc.expr });
        return {
            title: ui ? colLabel : meta.api,
            desc: meta.desc,
            formula: ui || meta.api,
            formulaLabel: ui ? 'UI COLUMNS' : 'SAP API COLUMN',
            example: `Source: ${meta.source}`,
            steps,
            resultLabel: ui ? colLabel : meta.api,
            resultExpr: key === 'status'
                ? (calc.expr || original)
                : (calc.expr ? `= ${calc.expr} = ${original}` : `= ${original}`),
        };
    }

    /**
     * Inputs + formula with real numbers for one cell (mirrors metrics()).
     * @returns {{inputs: Array<{label:string,value:string}>, expr: string}}
     */
    function calcFor(key, m, original) {
        const inp = (label, value) => ({ label, value: String(value) });
        switch (key) {
            case 'required_qty_bom': {
                const factor = Number(m.reqFactor) || 1;
                const inputs = [
                    inp('ReqBOMQuantity', qty(m.reqBom)),
                    inp('UOM', m.uom || '—'),
                ];
                if (factor !== 1) inputs.push(inp(factor === 144 ? 'GRO factor' : 'YD factor', String(factor)));
                return {
                    inputs,
                    expr: factor !== 1 ? `${qty(m.reqBom)} ÷ ${factor}` : '',
                };
            }
            case 'consumption': {
                const ratio = m.fgBom > 0 && m.reqBom > 0 ? m.reqBom / m.fgBom : null;
                if (ratio !== null && Math.abs(ratio - m.cons) < 0.0005) {
                    return {
                        inputs: [inp('BOM Req. Qty', qty(m.reqBom)), inp('SO.Qty with Scrap', qty(m.fgBom))],
                        expr: `${qty(m.reqBom)} ÷ ${qty(m.fgBom)}`,
                    };
                }
                const inputs = [inp('SAP Consumption (TEMPFIN)', num(m.sapCons ?? m.cons, 4))];
                if (ratio !== null) {
                    inputs.push(inp('BOM ratio (not used)', `${qty(m.reqBom)} ÷ ${qty(m.fgBom)} = ${num(ratio, 4)}`));
                }
                return { inputs, expr: '' };
            }
            case 'total_req_with_cons': {
                const factor = Number(m.reqFactor) || 1;
                const consShown = num(m.cons, 4);
                const consForCalc = Number(String(consShown).replace(/,/g, ''));
                const roundedProduct = m.fgBom > 0 ? (m.fgBom * consForCalc) / factor : null;
                const consText = (roundedProduct != null && Math.abs(snapQty(roundedProduct, 3) - snapQty(m.totalReq, 3)) >= 0.0005)
                    ? Number(m.cons).toLocaleString('en-IN', { maximumFractionDigits: 6 })
                    : consShown;
                const inputs = [
                    inp('SO.Qty with Scrap', qty(m.fgBom)),
                    inp('Consumption', consText),
                    inp('UOM', m.uom || '—'),
                ];
                if (factor !== 1) inputs.push(inp(factor === 144 ? 'GRO factor' : 'YD factor', String(factor)));
                const product = m.fgBom > 0
                    ? `${qty(m.fgBom)} × ${consText}`
                    : `BOM Req. Qty ${qty(m.reqBom)}`;
                return {
                    inputs,
                    expr: factor !== 1 ? `${product} ÷ ${factor}` : (m.fgBom > 0 ? product : ''),
                };
            }
            case 'total_so_qty': {
                const factor = Number(m.reqFactor) || 1;
                const parts = (m.peerReqsShown || []).filter((v) => v > 0);
                const inputs = [inp('BOM Req. Qty rows for this PO Item', parts.length || (m.peerReqs || []).length)];
                if (factor !== 1) {
                    inputs.push(inp('UOM', m.uom || '—'));
                    inputs.push(inp(factor === 144 ? 'GRO factor' : 'YD factor', String(factor)));
                }
                let expr = '';
                if (parts.length > 1) expr = parts.map((v) => qty(v)).join(' + ');
                else if (factor !== 1 && m.peerSoQty > 0) expr = `${qty(m.peerSoQty)} ÷ ${factor}`;
                return { inputs, expr };
            }
            case 'so_wise_qty':
                return {
                    inputs: [
                        inp('PO Qty', qty(m.orderQty)),
                        inp('BOM Req. Qty', qty(m.reqBomShown)),
                        inp('Total SO Qty', qty(m.peerSoQtyShown)),
                    ],
                    expr: m.peerSoQtyShown > 0 ? `${qty(m.orderQty)} × ${qty(m.reqBomShown)} ÷ ${qty(m.peerSoQtyShown)}` : '',
                };
            case 'so_wise_value':
                return {
                    inputs: [
                        inp('PO Value', money(m.totValue)),
                        inp('BOM Req. Qty', qty(m.reqBomShown)),
                        inp('Total SO Qty', qty(m.peerSoQtyShown)),
                    ],
                    expr: m.peerSoQtyShown > 0 ? `${money(m.totValue)} × ${qty(m.reqBomShown)} ÷ ${qty(m.peerSoQtyShown)}` : '',
                };
            case 'per_rate':
            case 'porate':
                return {
                    inputs: [inp('PO Value', money(m.totValue)), inp('PO Qty', qty(m.poQty))],
                    expr: m.poQty > 0 ? `${money(m.totValue)} ÷ ${qty(m.poQty)}` : '',
                };
            case 'totvalue':
                if (m.lineNet !== null && m.lineNet > 0) {
                    return { inputs: [inp('PO Value (PDF Amount)', money(m.lineNet))], expr: '' };
                }
                return {
                    inputs: [inp('PO Rate', num(m.perRate, 4)), inp('PO Qty', qty(m.orderQty))],
                    expr: `${num(m.perRate, 4)} × ${qty(m.orderQty)}`,
                };
            case 'budget_cost_per_gmt':
                // Direct zCOST TOTALINR value — no calculation, no formula
                return {
                    inputs: [inp('zCOST Total in INR', m.budgetTotalInr != null ? num(m.budgetTotalInr, 4) : '—')],
                    expr: '',
                };
            case 'actual_cost': {
                // Same rule as the server: (Total Value ÷ PO QTY), then ÷ 144 for GRO / GRS
                const buomU = String(m.buom || m.uom || '').toUpperCase();
                const isGrs = ['GRS', 'GRO', 'GR'].includes(buomU) || ['GRS', 'GRO', 'GR'].includes(String(m.uom || '').toUpperCase());
                const unitRate = m.poQty > 0 && m.totValue > 0 ? m.totValue / m.poQty : Number(m.poRate) || 0;
                const inputs = [
                    inp('PO Value', money(m.totValue)),
                    inp('PO Qty', qty(m.poQty)),
                ];
                if (isGrs) inputs.push(inp('UOM', buomU || 'GRO'));
                const base = m.poQty > 0 && m.totValue > 0
                    ? `${money(m.totValue)} ÷ ${qty(m.poQty)}`
                    : `PO Rate ${num(unitRate, 4)}`;
                return { inputs, expr: isGrs ? `(${base}) ÷ 144` : base };
            }
            case 'porate_budget_conv': {
                const cons = m.budgetCons != null ? Number(m.budgetCons) : 0;
                return {
                    inputs: [
                        inp('Actual PO Rate (INR)', fix2(m.poRateInr)),
                        inp('Bud.Cons.', num(cons, 4)),
                    ],
                    expr: `${fix2(m.poRateInr)} × ${num(cons, 4)}`,
                };
            }
            case 'actual_cost_inr':
                return {
                    inputs: [
                        inp('Actual cost', m.actual != null ? num(m.actual, 4) : '—'),
                        inp('E.curr (CONVR)', num(m.eCurr, 4)),
                    ],
                    expr: m.actual != null ? `${num(m.actual, 4)} × ${num(m.eCurr, 4)}` : '',
                };
            case 'po_value':
                return {
                    inputs: [
                        inp('PO Value', money(m.totValue)),
                        inp('BOM Req. Qty', qty(m.reqBomShown)),
                        inp('Total SO Qty', qty(m.peerSoQtyShown)),
                    ],
                    expr: m.peerSoQtyShown > 0 ? `${money(m.totValue)} × ${qty(m.reqBomShown)} ÷ ${qty(m.peerSoQtyShown)}` : '',
                };
            case 'budget_total':
                return {
                    inputs: [
                        inp('Bud.Rate/Garment', m.budgetTotalInr != null ? num(m.budgetTotalInr, 4) : '—'),
                        inp('Total Req. Qty', qty(m.totalReq)),
                    ],
                    expr: m.budgetTotalInr != null ? `${num(m.budgetTotalInr, 4)} × ${qty(m.totalReq)}` : '',
                };
            case 'actual_total':
                return {
                    inputs: [
                        inp('Actual PO Rate (INR)', m.actualInr != null ? num(m.actualInr, 4) : '—'),
                        inp('SO-wise Qty', qty(m.soWiseQty)),
                    ],
                    expr: m.actualInr != null ? `${num(m.actualInr, 4)} × ${qty(m.soWiseQty)}` : '',
                };
            case 'status': {
                const b = shown2(m.budgetTotalInr);
                const a = shown2(m.poRateBudgetConv);
                const inputs = [
                    inp('Actual Rate @ Budget Cons.', a != null ? fix2(a) : '—'),
                    inp('Bud.Rate/Garment', b != null ? fix2(b) : '—'),
                ];
                if (m.status.key === 'mapping') {
                    return { inputs, expr: 'No zCOST costing line linked → Mapping Required' };
                }
                inputs.unshift(inp('ReqBOMQuantity', qty(m.reqBom)));
                if (!(Number(m.reqBom) > 0)) {
                    return { inputs, expr: 'ReqBOMQuantity 0 → Need to Review' };
                }
                if (a != null && b != null && b > 0) {
                    return { inputs, expr: a > b ? `${fix2(a)} > ${fix2(b)} → Need to Review` : `${fix2(a)} ≤ ${fix2(b)} → Valid` };
                }
                return { inputs, expr: '' };
            }
            default:
                return { inputs: [inp('Original value', original)], expr: '' };
        }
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
            quotation: (() => {
                const hid = hide.has('quotation') ? '1' : '0';
                // zCOST sheet key is quotation item (POSNR), not zCOST line ITEM (costing_item_no)
                const item = r.quotation_item || r.QuotationItem || r.quote_item || '000010';
                return `<td data-col-id="quotation" data-hidden="${hid}">${quotationLinkHtml(m.quotation, item)}</td>`;
            })(),
            style: cell('style', dash(m.fgMat)),
            fg_material_desc: cell('fg_material_desc', dash(m.fgMatDesc)),
            so_qty: cell('so_qty', qty(m.fgQty), true),
            fg_qty_bom: cell('fg_qty_bom', qty(m.fgBom), true),
            material: cell('material', dash(m.poMat)),
            mat_desc: cell('mat_desc', dash(m.poDesc)),
            matgroup: cell('matgroup', dash(m.poGroup)),
            required_qty_bom: cell('required_qty_bom', qty(m.reqBomShown), true),
            consumption: cell('consumption', num(m.cons, 4), true),
            total_req_with_cons: cell('total_req_with_cons', qty(m.totalReq), true),
            tot_poqty: cell('tot_poqty', qty(m.poQty), true),
            total_so_qty: cell('total_so_qty', qty(snapQty(m.peerSoQtyShown, 4)), true),
            so_wise_qty: cell('so_wise_qty', qty(m.soWiseQty), true),
            so_wise_value: cell('so_wise_value', money(m.soWiseVal), true),
            ouom: cell('ouom', dash(m.uom)),
            per_rate: cell('per_rate', num(m.perRate, 4), true),
            totvalue: cell('totvalue', money(m.totValue), true),
            po_currency: cell('po_currency', dash(m.poCurr)),
            cost_description: cell('cost_description', dash(m.costDesc)),
            budgeted_cons: cell('budgeted_cons', m.budgetCons != null ? num(m.budgetCons, 4) : '—', true),
            budget_per_price: cell('budget_per_price', m.budgetPerPrice != null ? fix2(m.budgetPerPrice) : '—', true),
            budget_currency: cell('budget_currency', dash(m.budgetCurr)),
            budget_conv_rt: cell('budget_conv_rt', m.budgetConvRt != null ? num(m.budgetConvRt, 4) : '—', true),
            budget_cost_per_gmt: cell('budget_cost_per_gmt', m.budgetTotalInr != null ? fix2(m.budgetTotalInr) : '—', true, toneCls),
            conv: cell('conv', '1', true),
            porate: cell('porate', num(m.poRate, 4), true, toneCls),
            actual_cost: cell('actual_cost', m.actual != null ? fix2(m.actual) : '—', true, toneCls),
            porate_budget_conv: cell('porate_budget_conv', fix2(m.poRateBudgetConv), true, toneCls),
            actual_cost_inr: cell('actual_cost_inr', m.actualInr != null ? fix2(m.actualInr) : '—', true, toneCls),
            po_value: cell('po_value', money(m.poValue), true),
            budget_total: cell('budget_total', m.budgetTotal != null ? money(m.budgetTotal) : '—', true),
            actual_total: cell('actual_total', m.actualTotal != null ? money(m.actualTotal) : '—', true, toneCls),
            status: cell('status', `<span class="eve-status-wrap">${
                (st.key === 'ok' || st.key === 'review')
                    ? `<button type="button" class="eve-badge ${badgeCls}" data-status-idx="${i}" title="Show status reason">${esc(st.label)}</button>`
                    : `<span class="eve-badge ${badgeCls}">${esc(st.label)}</span>`
            }${
                (st.key === 'ok' && !r.manual_match) ? '' : `<button type="button" class="eve-map-btn${st.key === 'mapping' ? ' is-required' : ''}" data-map-idx="${i}" title="${st.key === 'mapping' ? 'Map this PO item to a zCOST costing line' : 'Change or remove the manual zCOST mapping'}"><span class="material-icons-round" aria-hidden="true">link</span>${st.key === 'mapping' ? 'Map' : 'Re-map'}</button>`
            }</span>`),
        };
        return `<tr class="eve-data-row ${toneCls}" data-row-idx="${i}" data-status="${esc(st.key)}">${COLS.map((c) => cells[c.id] || '').join('')}</tr>`;
    }

    function buildColMenuHtml(hidden) {
        const hide = new Set(hidden || []);
        const shown = COLS.length - hide.size;
        const items = COLS.map((c) => `
            <label class="eve-col-item" title="${esc(c.desc || c.label)}">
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
        setZcostUrl,
        statusOf,
        statusReason,
        explainFor,
        explainCharge,
        API_COL_REF,
        CHARGE_REF,
        money,
        qty,
        fmtDate,
    };
})(window);

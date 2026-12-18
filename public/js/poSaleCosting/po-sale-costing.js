/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 24/11/2026
 * DESCRIPTION : PO Sale Costing — search particular PO → detail + PO Items aside
*/
(function () {
    const page = document.getElementById('pscPage');
    if (!page) return;

    const $ = (id) => document.getElementById(id);
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
    const dash = (v) => (v === '' || v == null ? '—' : esc(v));
    const money = (n) => {
        if (n === '' || n == null || !Number.isFinite(Number(n))) return '—';
        return Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    const snapQty = (n, dig = 4) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return 0;
        const nearest = Math.round(x);
        if (Math.abs(x - nearest) < 0.0005) return nearest;
        const f = 10 ** dig;
        return Math.round(x * f) / f;
    };
    const qty = (n) => {
        if (n === '' || n == null || !Number.isFinite(Number(n))) return '—';
        const v = snapQty(n, 3);
        if (Math.abs(v - Math.round(v)) < 0.0005) {
            return Math.round(v).toLocaleString('en-IN');
        }
        return v.toLocaleString('en-IN', { maximumFractionDigits: 3 });
    };
    const num = (n, d = 2) => {
        if (n === '' || n == null || !Number.isFinite(Number(n))) return '—';
        const v = snapQty(n, d);
        if (Math.abs(v - Math.round(v)) < 0.0005) {
            return Math.round(v).toLocaleString('en-IN');
        }
        return v.toLocaleString('en-IN', { maximumFractionDigits: d });
    };
    function isPieceTrimRow(r) {
        const blob = `${r?.matgroup || ''} ${r?.material_group || ''} ${r?.mat_desc || ''} ${r?.material_desc || ''} ${r?.description || ''}`.toUpperCase();
        const uom = String(r?.ouom || r?.buom || r?.unit || '').toUpperCase();
        const pieceUom = !uom || uom === 'EA' || uom === 'PCS' || uom === 'PC' || uom === 'PAIR' || uom === 'SET';
        return pieceUom && /BUTTON|BTN|ZIPPER|ZIP|SNAP|HOOK|EYELET|RIVET|WASHER|BADGE/.test(blob);
    }
    function resolveBomConsumption(r, reqBom, fgBom) {
        const locked = !!(r && r.tempfin_cons_locked);
        let cons = nVal(r?.consumption);
        const gross = nVal(r?.gross);
        const budgeted = nVal(r?.budgeted_cons);
        if (cons !== null && cons > 0 && !locked) {
            if (gross !== null && gross > 1.05 && Math.abs(cons - gross) < 0.0001) cons = null;
            else if (budgeted !== null && budgeted > 1.05 && Math.abs(cons - budgeted) < 0.0001
                && gross !== null && Math.abs(budgeted - gross) < 0.0001) cons = null;
        }
        let derived = null;
        if (fgBom > 0 && reqBom > 0) derived = reqBom / fgBom;
        // CONSUMPTION = Component Req. Qty ÷ FG QTY whenever both exist — SAP TEMPFIN value is fallback only
        if (derived !== null && derived > 0) return snapQty(derived, 4);
        const soQty = nVal(r?.so_qty) ?? nVal(r?.prwise_so_qty) ?? nVal(r?.sale_order_quantity);
        const fromSo = (soQty && soQty > 0 && reqBom > 0) ? (reqBom / soQty) : null;

        // Piece trims (button/zipper EA): whole pieces — reject 0.00xx / 0.12-style shares
        if (isPieceTrimRow(r) && !locked) {
            const candidates = [cons, derived, fromSo].filter((v) => v !== null && v > 0);
            for (let i = 0; i < candidates.length; i += 1) {
                const v = candidates[i];
                const nearest = Math.round(v);
                if (nearest >= 1 && Math.abs(v - nearest) <= 0.2) {
                    return nearest;
                }
            }
            if (derived !== null && derived > 0 && derived < 0.05) {
                if (fromSo !== null && fromSo >= 0.5) return snapQty(fromSo, 4);
                if (cons !== null && cons >= 0.5) return snapQty(cons, 4);
                return 1;
            }
            if (cons !== null && cons > 0 && cons < 1) {
                if (fromSo !== null && fromSo >= 0.5) return snapQty(fromSo, 4);
                if (derived !== null && derived >= 0.5) return snapQty(derived, 4);
                return Math.max(1, Math.round(cons));
            }
        }
        if (cons !== null && cons > 0) return snapQty(cons, 4);
        if (derived !== null && derived > 0) return snapQty(derived, 4);
        return 0;
    }
    function resolveBomTotalReq(reqBom, fgBom, cons) {
        if (reqBom > 0 && fgBom > 0) {
            const derived = snapQty(reqBom / fgBom, 4);
            if (Math.abs(derived - cons) < 0.0005) return snapQty(reqBom, 4);
        }
        if (fgBom > 0 && cons > 0) return snapQty(fgBom * cons, 4);
        return snapQty(reqBom, 4);
    }
    /** SO Wise QTY = PO QTY × Component Req. Qty ÷ Total SO QTY (not capped — splits the full PO qty). */
    function resolveBomSoWiseQty(orderQty, reqShare, peerSoQty) {
        if (!(peerSoQty > 0) || !(reqShare > 0)) return 0;
        return snapQty(((Number(orderQty) || 0) * reqShare) / peerSoQty, 4);
    }
    const digits = (v) => String(v ?? '').replace(/\D/g, '');
    const fmtDate = (iso) => {
        const s = String(iso || '');
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
        if (m) {
            const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m[2]) - 1];
            return `${m[3]}-${mon}-${m[1]}`;
        }
        const d = new Date(s);
        if (!Number.isNaN(d.getTime())) {
            const dd = String(d.getDate()).padStart(2, '0');
            const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
            return `${dd}-${mon}-${d.getFullYear()}`;
        }
        return dash(iso);
    };

    const cfg = {
        validateUrl: page.dataset.validateUrl || 'purchase-order/validate',
        validateBulkUrl: page.dataset.validateBulkUrl || 'posalecosting/validate-bulk',
        passUrl: page.dataset.passUrl || 'purchase-order/pass',
        manualMapUrl: page.dataset.manualMapUrl || 'purchase-order/manual-map',
        chargesUrl: page.dataset.chargesUrl || 'purchase-order/charges',
        portalRevertUrl: page.dataset.portalRevertUrl || 'purchase-order/portal-revert',
        pdfUrl: page.dataset.pdfUrl || 'purchase-order/pdf',
        purchaseOrderUrl: page.dataset.purchaseOrderUrl || 'purchase-order',
        listUrl: page.dataset.listUrl || 'posalecosting/data',
        zcostUrl: page.dataset.zcostUrl || 'zcost',
        canPass: page.dataset.canPassPo === '1',
        canValidate: page.dataset.canValidate === '1',
        canSapRevert: page.dataset.canSapRevert === '1',
        canPortalRevert: page.dataset.canPortalRevert === '1',
        canEsign: page.dataset.canEsign === '1',
        startPo: digits(page.dataset.startPo || ''),
        startMat: String(page.dataset.startMat || 'trims').toLowerCase(),
    };

    let activePo = '';
    let matCat = 'all';
    let listBrand = '';
    let listPoFilter = '';
    let listRows = [];
    let listFiltered = [];
    let listTotals = null;
    let listPage = 1;
    /* Keep each page short so the table fits the viewport and horizontal scroll stays visible */
    let listPageSize = 10;
    let listServerTotal = 0;
    let listPageCount = 1;
    let listFetching = false;
    let listLoadedOnce = false;
    let listQuickQ = '';
    let listStatusFilter = ''; // '', PASSED, NEED_TO_REVIEW, MAPPING_REQUIRED
    // Default: oldest PO date first (priority approval on page 1)
    let listSortKey = 'date';
    let listSortDir = 'asc';
    let listItemCache = Object.create(null);
    let listValidateQueue = [];
    let listRuntimeRunning = false;
    let listRuntimeToken = 0;
    let listValidatingPos = new Set();
    let validatePayload = null;
    let costLines = [];
    let asideItems = [];
    let activeItemKey = '';
    let activeTab = 'exiting';
    let chargesSummary = null;
    /** Flat rows shown in the View modal (all PO items). */
    let modalExitingRows = [];
    let chargesLoading = false;
    let matchRow = null;
    let matchPickKey = '';
    let formulaAnchor = null;
    /** Chart.js instances for Validation Summary */
    const summaryCharts = { coverage: null, rates: null, cost: null, status: null };
    /** Chart.js instances for Overall Summary modal */
    const overallCharts = { bom: null, zcost: null, sales: null, quote: null };

    /** Delay before showing overlay so fast APIs do not flash a long spinner. */
    let loadingShowTimer = null;
    let loadingToken = 0;

    function setLoading(on, message, opts = {}) {
        if (!window.rptLoader) return;
        if (loadingShowTimer) {
            clearTimeout(loadingShowTimer);
            loadingShowTimer = null;
        }
        if (on) {
            const msg = String(message || opts.message || 'Loading Released PO…');
            const mode = String(opts.mode || '').toLowerCase();
            let steps = Array.isArray(opts.steps) ? opts.steps.filter(Boolean) : null;
            let hint = opts.hint != null ? String(opts.hint) : '';
            if (!steps || !steps.length) {
                if (mode === 'list') {
                    steps = [
                        'Loading purchase orders…',
                        'Connecting to SAP…',
                        'Building Released PO list…',
                    ];
                    hint = hint || 'Please wait while we fetch data from SAP';
                } else if (mode === 'validate' || mode === 'bulk') {
                    steps = [
                        'Validating purchase orders…',
                        'Matching lines to costing…',
                        'Updating status badges…',
                    ];
                    hint = hint || 'Bulk validation in progress — this may take a moment';
                } else if (mode === 'detail') {
                    steps = [
                        msg,
                        'Loading PO items…',
                        'Validating costing lines…',
                    ];
                    hint = hint || 'Opening purchase order detail';
                } else {
                    steps = [msg, 'Fetching from SAP…', 'Preparing results…'];
                }
            }
            const token = ++loadingToken;
            const showNow = () => {
                if (token !== loadingToken) return;
                window.rptLoader.show({
                    solid: true,
                    kicker: opts.kicker || 'Released PO',
                    message: steps[0] || msg,
                    hint,
                    steps,
                });
            };
            // Skip delay when caller needs an immediate overlay (long SAP calls).
            const delayMs = opts.immediate === true
                ? 0
                : Math.max(0, Number(opts.delayMs != null ? opts.delayMs : 160));
            if (delayMs === 0) showNow();
            else loadingShowTimer = setTimeout(showNow, delayMs);
        } else {
            loadingToken += 1;
            if (typeof window.rptLoader.hide === 'function') {
                window.rptLoader.hide(true);
            }
        }
    }

    /**
     * UI column key → SAP OData field
     * From Z_QUOTATIONZCOSTCOM_CDS / Z_QuotationZCostCom (+ ZCOSTI* for costing)
     * Aside "Qty"  → OrderQuantity (tot_poqty)
     * Aside "Rate" → NetPriceAmount / OrderQuantity (porate)
     */
    const API_COL_REF = {
        status: {
            api: 'ActualCost ≤ TOTALINR/GROSS',
            source: 'Z_QuotationZCostCom + ZCOSTI',
            desc: 'PASS when ActualCost ≤ RATE (budget per GMT).',
        },
        pono: { api: 'PurchaseOrder', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'Purchase order number.' },
        po_date: { api: 'PurchaseOrderDate', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'Purchase order date.' },
        salordno: { api: 'SalesOrderReference', source: 'Z_QuotationZCostCom', desc: 'Sales order number.' },
        style: { api: 'style', source: 'Z_QuotationZCostCom', desc: 'FG Material / style code from sales order.' },
        so_qty: { api: 'SaleOrderQuantity', source: 'Z_QuotationZCostCom', desc: 'Sales order quantity (garment qty).' },
        fg_order_qty: { api: 'SaleOrderQuantity', source: 'Z_QuotationZCostCom', desc: 'FG Order QTY = SaleOrderQuantity.' },
        fg_qty_bom: {
            api: 'FG_HEAD_QTY',
            source: 'Z_QuotationZCostCom / TEMPFIN',
            desc: 'FG QTY (BOM) = FG_HEAD_QTY (BOM FG head quantity).',
        },
        required_qty_bom: { api: 'ReqBOMQuantity', source: 'Z_QuotationZCostCom', desc: 'Required QTY (BOM) = ReqBOMQuantity.' },
        consumption: {
            api: 'ReqBOMQuantity / FG_HEAD_QTY',
            source: 'Z_QuotationZCostCom / TEMPFIN',
            desc: 'CONSUMPTION = Required QTY (BOM) ÷ FG QTY (BOM) [FG_HEAD_QTY].',
        },
        total_req_with_cons: {
            api: 'FG_HEAD_QTY × CONSUMPTION',
            source: 'Derived',
            desc: 'Total Req.Qty with Consumption = FG QTY (BOM) [FG_HEAD_QTY] × CONSUMPTION.',
        },
        total_so_qty: {
            api: 'Σ ReqBOMQuantity',
            source: 'Z_QuotationZCostCom',
            desc: 'Total SO QTY = sum of ReqBOMQuantity across SO lines for this PO item.',
        },
        so_wise_qty: {
            api: 'OrderQuantity × Component Req. Qty / Total SO QTY',
            source: 'Z_QuotationZCostCom',
            desc: 'SO Wise QTY = PO QTY × Component Req. Qty ÷ Total SO QTY.',
        },
        so_wise_value: {
            api: 'Per Rate (PO) × SO Wise QTY × CONV',
            source: 'Derived',
            desc: 'SO Wise PO Value = Per Rate (PO) × SO Wise QTY × CONV.',
        },
        waste: { api: 'WSTE', source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS', desc: 'Wastage percentage from costing line.' },
        reqqty: { api: 'ReqBOMQuantity', source: 'Z_QuotationZCostCom', desc: 'Required BOM quantity.' },
        budgeted_cons: {
            api: 'GROSS',
            source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
            desc: 'Budget Consumption = zCOST GROSS',
        },
        budget_per_price: { api: 'PURP', source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS', desc: 'Budget Per.Price = zCOST PURP only (never RATE).' },
        budget_cost_per_gmt: {
            api: 'TOTALINR',
            source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
            desc: 'Budget Cost Per Garment = zCOST TOTALINR only (not ÷ GROSS).',
        },
        costing_rate: {
            api: 'PURP × CONVR',
            source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
            desc: 'COSTING RATE PO = Budget Per.Price × Budget Conv RT (Excel =AC*AE).',
        },
        tot_poqty: { api: 'OrderQuantity', source: 'Z_QuotationZCostCom', desc: 'PO order quantity (aside Qty).' },
        porate: {
            api: 'NetPriceAmount / OrderQuantity',
            source: 'Z_QuotationZCostCom',
            desc: 'PO unit rate (aside Rate) = NetPriceAmount ÷ OrderQuantity.',
        },
        totvalue: {
            api: 'Per Rate (PO) × SO Wise QTY × CONV',
            source: 'Derived',
            desc: 'Total Value (classic TOTVALUE) = Per Rate × SO Wise QTY × CONV.',
        },
        qty_variance: {
            api: 'OrderQuantity − ReqBOMQuantity',
            source: 'Z_QuotationZCostCom',
            desc: 'Quantity variance = SO-wise PO qty (OrderQuantity) − BOM requirement (ReqBOMQuantity).',
        },
        rate_variance: {
            api: '(NetPriceAmount/OrderQuantity) − (TOTALINR/GROSS)',
            source: 'Z_QuotationZCostCom + ZCOSTI',
            desc: 'Rate variance = PO rate − costing rate.',
        },
        material: { api: 'Material', source: 'Z_QuotationZCostCom', desc: 'Material number.' },
        mat_desc: { api: 'MaterialDesc', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO material description (MAT_DESC).' },
        matgroup: { api: 'MaterialGroup', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO material group (MATGROUP).' },
        ouom: { api: 'PurchaseOrderQuantityUnit', source: 'Z_QuotationZCostCom', desc: 'PO quantity unit.' },
        po_currency: { api: 'DocumentCurrency', source: 'Z_QuotationZCostCom / TEMPFIN', desc: 'PO document currency (PO_CURRENCY).' },
        budget_inr: { api: 'TOTALINR', source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS / TEMPFIN', desc: 'Budget total in INR (BUDGET_INR / TOTALINR).' },
        po_value: { api: 'NetPriceAmount × ReqBOMQuantity ÷ Σ ReqBOMQuantity', source: 'Derived (Z_QuotationZCostCom)', desc: 'PO Value = SO Wise PO Value (share of PO line Amount for this sale order).' },
        budget_total: { api: 'TOTALINR × Total Req.Qty', source: 'Derived (ZCOSTI + BOM)', desc: 'Budget = Budget Cost Per Garment × Total Req.Qty.' },
        actual_total: { api: 'Actual cost × CONVR × SO Wise QTY', source: 'Derived (PO + ZCOSTI)', desc: 'Actual Total = Actual Cost (INR) × SO Wise QTY.' },
        cost_description: {
            api: 'MaterialDescription (zCOST line)',
            source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
            desc: 'Budget Material Description = description of the matched zCOST costing line.',
        },
        budget_currency: {
            api: 'CURUNIT',
            source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
            desc: 'Budget Currency = zCOST CURUNIT (currency of the budget).',
        },
        budget_conv_rt: {
            api: 'CONVR',
            source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
            desc: 'Budget Conv RT = zCOST CONVR (FX rate, e.g. 87 for USD).',
        },
        conv: {
            api: 'TEMPFIN.CONV / default 1',
            source: 'TEMPFIN / PASSPO (not in ZCOST CDS)',
            desc: 'Unit conversion factor. ZCOST has CONVR (FX) only, not CONV. When TEMPFIN CONV is missing, UI shows 1 (same as Excel / calc default).',
        },
        buom: { api: 'BUOM / PurchaseOrderQuantityUnit', source: 'TEMPFIN / Z_QuotationZCostCom', desc: 'Base / order unit of measure (BUOM).' },
        quotation: { api: 'QuotationNo', source: 'Z_QuotationZCostCom', desc: 'Customer / sales quotation number (QuotationNo) linked to the sales order.' },
        fg_material_desc: {
            api: 'styleDec',
            source: 'Z_QuotationZCostCom',
            desc: 'FG Material Description = styleDec.',
        },
        costing_quotation_no: { api: 'CostingQuotationNo', source: 'Z_QuotationZCostCom', desc: 'zCOST quotation number.' },
        zsection: { api: 'ZSECTION', source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS', desc: 'Costing section.' },
        maktx: { api: 'MAKTX', source: 'ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS', desc: 'Costing line description.' },
        actual_cost: {
            api: 'BUOM EA → TotValue/Qty · GRS → (TotValue/Qty)/144×CONVR · YD → (TotValue/Qty)/0.914×CONVR',
            source: 'Z_QuotationZCostCom (NetPriceAmount / OrderQuantity)',
            desc: 'Actual Cost: EA = TotValue÷Qty; GRS/GRO = (TotValue÷Qty)÷144×CONVR; YD = (TotValue÷Qty)÷0.914×CONVR; otherwise TotValue÷Qty.',
        },
        variance_pct: {
            api: '(Actual − TOTALINR/GROSS) ÷ (TOTALINR/GROSS) × 100',
            source: 'Z_QuotationZCostCom + ZCOSTI',
            desc: 'Variance % = (Actual − Budget) ÷ Budget × 100.',
        },
        poitem: { api: 'PurchaseOrderItem', source: 'Z_QuotationZCostCom', desc: 'Purchase order item.' },
    };

    function cellBtn(key, idx, html, extraClass = '') {
        return `<button type="button" class="pcw-formula-cell${extraClass ? ` ${extraClass}` : ''}" data-explain="${esc(key)}" data-idx="${idx}">${html}</button>`;
    }

    let confirmResolver = null;

    function closeConfirmDialog(result) {
        const modal = $('pscConfirmModal');
        if (!modal || modal.hidden) {
            if (confirmResolver) {
                const resolve = confirmResolver;
                confirmResolver = null;
                resolve(!!result);
            }
            return;
        }
        modal.hidden = true;
        modal.setAttribute('aria-hidden', 'true');
        modal.classList.remove('is-danger', 'is-warn');
        document.body.classList.remove('psc-confirm-open');
        const resolve = confirmResolver;
        confirmResolver = null;
        if (resolve) resolve(!!result);
    }

    /**
     * Custom confirm matching PSC UI (replaces window.confirm).
     * @param {{ title?: string, message?: string, confirmLabel?: string, cancelLabel?: string, tone?: 'primary'|'warn'|'danger', icon?: string }} opts
     * @returns {Promise<boolean>}
     */
    function confirmDialog(opts = {}) {
        const modal = $('pscConfirmModal');
        if (!modal) {
            return Promise.resolve(window.confirm(opts.message || 'Are you sure?'));
        }
        if (confirmResolver) closeConfirmDialog(false);

        const tone = opts.tone === 'danger' || opts.tone === 'warn' ? opts.tone : 'primary';
        modal.classList.toggle('is-danger', tone === 'danger');
        modal.classList.toggle('is-warn', tone === 'warn');

        const iconEl = $('pscConfirmIcon');
        if (iconEl) {
            iconEl.textContent = opts.icon
                || (tone === 'danger' ? 'warning' : tone === 'warn' ? 'report_problem' : 'help');
        }
        if ($('pscConfirmTitle')) $('pscConfirmTitle').textContent = opts.title || 'Confirm';
        if ($('pscConfirmMessage')) $('pscConfirmMessage').textContent = opts.message || 'Are you sure?';
        if ($('pscConfirmOk')) $('pscConfirmOk').textContent = opts.confirmLabel || 'Continue';
        if ($('pscConfirmCancel')) $('pscConfirmCancel').textContent = opts.cancelLabel || 'Cancel';

        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('psc-confirm-open');
        requestAnimationFrame(() => $('pscConfirmOk')?.focus());

        return new Promise((resolve) => {
            confirmResolver = resolve;
        });
    }

    function toast(msg, ms = 2800) {
        const el = $('pscToast');
        if (!el) return;
        el.textContent = msg;
        el.hidden = false;
        clearTimeout(toast._t);
        toast._t = setTimeout(() => { el.hidden = true; }, ms);
    }

    function setListHeaderFiltersVisible(on) {
        const el = $('pscListHeaderFilters');
        if (el) el.hidden = !on;
    }

    function showLookup() {
        if ($('pscLookup')) $('pscLookup').hidden = false;
        if ($('pscList')) $('pscList').hidden = true;
        if ($('pscDetail')) $('pscDetail').hidden = true;
        if ($('pscHeaderForm')) $('pscHeaderForm').hidden = true;
        setListHeaderFiltersVisible(false);
        if ($('pscPageTitle')) $('pscPageTitle').hidden = false;
        page.classList.add('is-psc-lookup');
        page.classList.remove('is-psc-detail', 'is-psc-list', 'is-costing-bulk');
        syncPassButton();
        setTimeout(() => $('pscPoInput')?.focus(), 80);
    }

    function showList() {
        if ($('pscLookup')) $('pscLookup').hidden = true;
        if ($('pscList')) $('pscList').hidden = false;
        if ($('pscDetail')) $('pscDetail').hidden = true;
        if ($('pscHeaderForm')) $('pscHeaderForm').hidden = true;
        setListHeaderFiltersVisible(true);
        syncListHeaderFilters();
        if ($('pscPageTitle')) $('pscPageTitle').hidden = false;
        page.classList.add('is-psc-list', 'is-costing-bulk');
        page.classList.remove('is-psc-lookup', 'is-psc-detail');
        syncPassButton();
    }

    function showDetail() {
        if ($('pscLookup')) $('pscLookup').hidden = true;
        if ($('pscList')) $('pscList').hidden = true;
        if ($('pscDetail')) $('pscDetail').hidden = false;
        if ($('pscHeaderForm')) $('pscHeaderForm').hidden = false;
        setListHeaderFiltersVisible(false);
        if ($('pscPageTitle')) $('pscPageTitle').hidden = true;
        if ($('pscHdrPo') && activePo) $('pscHdrPo').value = activePo;
        page.classList.add('is-psc-detail');
        page.classList.remove('is-psc-lookup', 'is-psc-list', 'is-costing-bulk');
        syncPassButton();
    }

    function setUrlPo(po, opts = {}) {
        try {
            const u = new URL(window.location.href);
            if (po) u.searchParams.set('po', po);
            else u.searchParams.delete('po');
            const mat = selectedMat();
            if (mat && mat !== 'all') u.searchParams.set('mat_cat', mat);
            else u.searchParams.delete('mat_cat');
            if (listBrand) u.searchParams.set('brand', listBrand);
            else u.searchParams.delete('brand');
            if (opts.list || (!po && listLoadedOnce)) u.searchParams.set('list', '1');
            else u.searchParams.delete('list');
            history.pushState({
                pscPo: po || '',
                matCat: mat,
                brand: listBrand,
                list: !!(opts.list || (!po && listLoadedOnce)),
            }, '', u.toString());
        } catch (_) {}
    }

    function workbenchUrl(po, action) {
        const base = cfg.purchaseOrderUrl || 'purchase-order';
        const u = new URL(base, window.location.origin);
        u.searchParams.set('view', 'costing');
        if (po) u.searchParams.set('po', po);
        u.searchParams.set('mat_cat', selectedMat());
        if (action) u.searchParams.set('open', action);
        return u.pathname + u.search;
    }

    /** Same-page detail URL for PO Wise Costing (open in new tab). */
    function detailUrl(po) {
        const clean = digits(po);
        const u = new URL(window.location.pathname, window.location.origin);
        if (clean) u.searchParams.set('po', clean);
        const mat = selectedMat();
        if (mat && mat !== 'all') u.searchParams.set('mat_cat', mat);
        return u.pathname + u.search;
    }

    function pdfUrlFor(po) {
        const clean = digits(po || activePo);
        if (!clean) return '';
        const base = cfg.pdfUrl || 'purchase-order/pdf';
        const u = new URL(base, window.location.href);
        u.searchParams.set('po', clean);
        u.searchParams.set('_', String(Date.now()));
        // Chrome built-in PDF viewer only
        return u.toString();
    }

    function listRemarksCell(r) {
        const all = Array.isArray(r.remarks_all)
            ? r.remarks_all.map((x) => String(x || '').trim()).filter(Boolean)
            : [];
        const note = all[0] || String(r.remarks || r.status_remarks || '').trim();
        if (!note) {
            return `<span class="psc-remarks-chip is-empty" title="No remarks">
                <span class="material-icons-round" aria-hidden="true">chat_bubble_outline</span>
                <em>NA</em>
            </span>`;
        }
        const count = Math.max(all.length, Number(r.remarks_count) || 0, 1);
        const tip = count > 1 ? `${count} remarks · open in workbench` : note;
        const badge = count > 1
            ? `<span class="pcb-remarks-count" aria-hidden="true">${count}</span>`
            : '';
        return `<button type="button" class="pcb-remarks-btn is-chip" data-po="${esc(r.purchase_order)}"
            title="${esc(tip)}" aria-label="View remarks for PO ${esc(r.purchase_order)}">
            <span class="material-icons-round" aria-hidden="true">chat_bubble_outline</span>
            <span class="pcb-remarks-label">View</span>
            ${badge}
        </button>`;
    }

    function listSentCell(r) {
        const status = String(r.sent_receive_status || '').trim();
        const to = String(r.mail_to || '').trim();
        const email = String(r.mail_email || '').trim();
        const done = !!status || !!to || !!email;
        const tip = [
            status || 'Send PO mail',
            to ? `To ${to}` : '',
            email,
        ].filter(Boolean).join(' · ');
        const label = done ? (to || status || 'Sent') : 'Sent';
        const icon = done ? 'mark_email_read' : 'send';
        const tone = done ? 'is-done' : 'is-pending';
        const noAccess = cfg.canEsign === false;
        return `<button type="button" class="pcb-sent-btn ${tone}" data-po="${esc(r.purchase_order)}"
            title="${esc(noAccess ? 'Sent permission required' : tip)}"
            ${noAccess ? 'disabled' : ''}>
            <span class="material-icons-round" aria-hidden="true">${icon}</span>
            <span>${esc(label)}</span>
        </button>`;
    }

    function listSentReceiveLogCell(r) {
        const status = String(r.sent_receive_status || '').trim();
        const to = String(r.mail_to || '').trim();
        const from = String(r.mail_from || '').trim();
        const email = String(r.mail_email || '').trim();
        const hasLog = !!status || !!to || !!from || !!email;
        const cls = String(status).toLowerCase().includes('receiv')
            ? 'is-receive'
            : (hasLog ? 'is-sent' : 'is-empty');
        const userLine = to || from || (hasLog ? status : 'No log');
        const mailLine = email || (hasLog ? status : '—');
        const tip = hasLog
            ? [status, from && to ? `${from} → ${to}` : (to || from), email, r.mail_at].filter(Boolean).join(' · ')
            : 'No sent / receive log';
        return `<button type="button" class="pcb-mail-cell pcb-mail-btn ${cls}" data-po="${esc(r.purchase_order)}"
            title="${esc(tip)}">
            <span class="pcb-mail-user">${esc(userLine)}</span>
            <span class="pcb-mail-email">${esc(mailLine)}</span>
        </button>`;
    }

    function listEsignCell(r) {
        let s = String(r.esign_status || '').trim();
        if (!s || s === '—') s = 'Not Started';
        const low = s.toLowerCase();
        let tone = 'is-pending';
        if (low.includes('complet') || (low.includes('signed') && !low.includes('partial'))) tone = 'is-done';
        else if (low.includes('reject') || low.includes('fail')) tone = 'is-fail';
        else if (low.includes('pending') || low.includes('partial') || low.includes('checker') || low.includes('authoris')) {
            tone = 'is-review';
        }
        const noAccess = cfg.canEsign === false;
        return `<button type="button" class="pcb-esign-btn ${tone}" data-po="${esc(r.purchase_order)}"
            title="${noAccess ? 'eSign permission required' : `Open eSign · ${esc(s)}`}"
            ${noAccess ? 'disabled' : ''}>
            <span class="material-icons-round" aria-hidden="true">draw</span>
            <span>eSign</span>
        </button>`;
    }

    function listPortalRevertCell(r) {
        const noAccess = !cfg.canPortalRevert;
        return `<button type="button" class="pcb-portal-revert-btn" data-po="${esc(r.purchase_order)}"
            title="${noAccess ? 'Portal Revert permission required' : 'Portal Revert — clear release log + delete PO PDF'}"
            ${noAccess ? 'disabled' : ''}>
            <span class="material-icons-round" aria-hidden="true">undo</span>
            <span>Portal Revert</span>
        </button>`;
    }

    function listPdfCell(r) {
        return `<button type="button" class="pcb-pdf-btn" data-po="${esc(r.purchase_order)}" title="View PO PDF">
            <span class="material-icons-round">picture_as_pdf</span>
            View PDF
        </button>`;
    }

    function listActionCells(r) {
        return [
            `<td class="psc-act-cell">${listRemarksCell(r)}</td>`,
            `<td class="psc-act-cell">${listSentCell(r)}</td>`,
            `<td class="psc-act-cell">${listSentReceiveLogCell(r)}</td>`,
            `<td class="psc-act-cell">${listEsignCell(r)}</td>`,
            `<td class="psc-act-cell">${listPortalRevertCell(r)}</td>`,
            `<td class="psc-act-cell">${listPdfCell(r)}</td>`,
        ].join('');
    }

    /** Reorder table cells that carry data-col-id (keeps leading colspan cells first). */
    function applyDataColOrder(table, order) {
        if (!table || !Array.isArray(order) || !order.length) return;
        table.querySelectorAll('thead tr, tbody tr, tfoot tr').forEach((tr) => {
            if (tr.classList.contains('pwv-empty-row')) return;
            const children = Array.from(tr.children);
            const byId = Object.create(null);
            const leading = [];
            const trailing = [];
            let seenKeyed = false;
            children.forEach((cell) => {
                const key = cell.getAttribute('data-col-id');
                if (key) {
                    byId[key] = cell;
                    seenKeyed = true;
                } else if (!seenKeyed) {
                    leading.push(cell);
                } else {
                    trailing.push(cell);
                }
            });
            if (!Object.keys(byId).length) return;
            const frag = document.createDocumentFragment();
            leading.forEach((c) => frag.appendChild(c));
            order.forEach((id) => {
                if (byId[id]) frag.appendChild(byId[id]);
            });
            trailing.forEach((c) => frag.appendChild(c));
            tr.appendChild(frag);
        });
    }

    function bindColMgrListDrag(root, {
        itemSelector = '[data-col-item]',
        idOf = (el) => el.getAttribute('data-col-item'),
        onMove,
    } = {}) {
        if (!root || typeof onMove !== 'function') return;
        let dragFrom = null;
        const clearMarks = () => root.querySelectorAll('.is-drag-over, .is-dragging')
            .forEach((el) => el.classList.remove('is-drag-over', 'is-dragging'));
        root.addEventListener('dragstart', (e) => {
            const item = e.target.closest?.(itemSelector);
            const id = item ? idOf(item) : null;
            if (!id) return;
            dragFrom = id;
            item.classList.add('is-dragging');
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'move';
                try { e.dataTransfer.setData('text/plain', id); } catch (_) { /* ignore */ }
            }
        });
        root.addEventListener('dragover', (e) => {
            const item = e.target.closest?.(itemSelector);
            if (dragFrom === null || !item) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            root.querySelectorAll('.is-drag-over').forEach((el) => {
                if (el !== item) el.classList.remove('is-drag-over');
            });
            if (idOf(item) !== dragFrom) item.classList.add('is-drag-over');
        });
        root.addEventListener('drop', (e) => {
            const item = e.target.closest?.(itemSelector);
            if (dragFrom === null || !item) return;
            e.preventDefault();
            const from = dragFrom;
            const to = idOf(item);
            dragFrom = null;
            clearMarks();
            if (from && to && from !== to) onMove(from, to);
        });
        root.addEventListener('dragend', () => {
            dragFrom = null;
            clearMarks();
        });
    }

    function moveIdInOrder(order, from, target) {
        if (!from || from === target) return order.slice();
        const next = order.filter((id) => id !== from);
        const fromPos = order.indexOf(from);
        const toPos = next.indexOf(target);
        if (fromPos < 0 || toPos < 0) return order.slice();
        const insertAt = fromPos <= order.indexOf(target) ? toPos + 1 : toPos;
        next.splice(insertAt, 0, from);
        return next;
    }

    /** Sale Order Wise / Exiting view columns — hide/save + filters */
    // Order follows data source: PO header → Quotation → SO → COOIS → PO → BOM → CALCULATION → ZCOST → CALCULATION
    // grp = data source band (header row 1), desc = description (row 2), label = column name (row 3)
    const EXITING_COLS = [
        { id: 'pono', label: 'PO Number', grp: 'hdr', desc: 'PO Number' },
        { id: 'po_date', label: 'PO Date', grp: 'hdr', desc: 'PO Date' },
        { id: 'poitem', label: 'PO Item', grp: 'hdr', desc: 'PO Item' },
        { id: 'quotation', label: 'Quotation', grp: 'quo', desc: 'Quotation' },
        { id: 'salordno', label: 'Sale Order', grp: 'so', desc: 'Sale Order Number' },
        { id: 'style', label: 'FG Material', grp: 'so', desc: 'Sale Order Header Material' },
        { id: 'fg_material_desc', label: 'FG Material Description', grp: 'so', desc: 'FG Material Description' },
        { id: 'so_qty', label: 'FG Qty', numeric: true, grp: 'so', desc: 'FG Qty as per Sale Order' },
        { id: 'fg_qty_bom', label: 'FG QTY (as per BOM)', numeric: true, grp: 'coois', desc: 'FG Qty as per BOM Header' },
        { id: 'material', label: 'PO Material', grp: 'po', desc: 'PO Material' },
        { id: 'mat_desc', label: 'PO Material Description', grp: 'po', desc: 'PO Material Description' },
        { id: 'matgroup', label: 'PO Material Group', grp: 'po', desc: 'PO Material Group' },
        { id: 'tot_poqty', label: 'PO QTY', numeric: true, grp: 'po', desc: 'PO Qty' },
        { id: 'ouom', label: 'UOM', grp: 'po', desc: 'UOM' },
        { id: 'per_rate', label: 'Per Rate', numeric: true, grp: 'po', desc: 'Per Rate' },
        { id: 'totvalue', label: 'Total Value', numeric: true, grp: 'po', desc: 'Total Amount' },
        { id: 'po_currency', label: 'PO Currency', grp: 'po', desc: 'Currency (PO)' },
        { id: 'required_qty_bom', label: 'Component Req. Qty (as per BOM)', numeric: true, grp: 'bom', desc: 'Component Req. Qty' },
        { id: 'consumption', label: 'CONSUMPTION', numeric: true, grp: 'calc', desc: 'Consumption' },
        { id: 'total_req_with_cons', label: 'Total Req.Qty', numeric: true, grp: 'calc', desc: 'Total Req. Qty with Cons' },
        { id: 'total_so_qty', label: 'Total SO QTY', numeric: true, grp: 'calc', desc: 'Total SO Req. Qty' },
        { id: 'so_wise_qty', label: 'SO Wise QTY', numeric: true, grp: 'calc', desc: 'SO Wise PO Qty' },
        { id: 'so_wise_value', label: 'SO Wise PO Value', numeric: true, grp: 'calc', desc: 'SO Wise PO Value' },
        { id: 'cost_description', label: 'Material Description', grp: 'zcost', desc: 'Budget Material Description' },
        { id: 'budgeted_cons', label: 'Budget Consumption', numeric: true, grp: 'zcost', desc: 'ZCOST (Gross)' },
        { id: 'budget_conv_rt', label: 'Budget Conv RT', numeric: true, grp: 'zcost', desc: 'ZCOST (E.Curr)' },
        { id: 'budget_currency', label: 'Budget Currency', grp: 'zcost', desc: 'ZCOST (Curr)' },
        { id: 'budget_per_price', label: 'Budget Per.Price', numeric: true, grp: 'zcost', desc: 'ZCOST (P.Price)' },
        { id: 'budget_cost_per_gmt', label: 'Budget Cost Per Garment', numeric: true, grp: 'zcost', desc: 'ZCOST (Total in INR)' },
        { id: 'buom', label: 'BUOM', grp: 'zcost', desc: 'Budget UOM' },
        { id: 'conv', label: 'CONV', numeric: true, grp: 'calc2', desc: 'Unit Conversion' },
        { id: 'porate', label: 'Actual PO Cost', numeric: true, grp: 'calc2', desc: 'Actual PO Cost (PO Rate)' },
        { id: 'porate_inr', label: 'Actual PO Rate (INR)', numeric: true, grp: 'calc2', desc: 'Actual PO Rate × E.curr (CONVR) · GRO ÷ 144 · YD ÷ 0.914' },
        { id: 'status', label: 'Status', grp: 'calc2', desc: 'Validation Status' },
    ];
    const EXITING_GROUP_LABEL = {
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
    const EXITING_COL_STORAGE = 'psc_exiting_hidden_cols_v1';
    const EXITING_COL_ORDER_STORAGE = 'psc_exiting_col_order_v3';
    let exitingHiddenCols = [];
    let exitingColOrder = EXITING_COLS.map((c) => c.id);
    let exitingFiltersOpen = false;

    function exitingDefaultOrder() {
        return EXITING_COLS.map((c) => c.id);
    }

    function normalizeExitingOrder(ids) {
        const known = new Set(EXITING_COLS.map((c) => c.id));
        const seen = new Set();
        const next = [];
        (Array.isArray(ids) ? ids : []).forEach((id) => {
            if (!known.has(id) || seen.has(id)) return;
            seen.add(id);
            next.push(id);
        });
        // Columns added after the user saved an order go next to their default neighbour, not at the end
        EXITING_COLS.forEach((c, idx) => {
            if (seen.has(c.id)) return;
            const prev = idx > 0 ? EXITING_COLS[idx - 1].id : null;
            const at = prev ? next.indexOf(prev) : -1;
            if (at >= 0) next.splice(at + 1, 0, c.id);
            else next.push(c.id);
            seen.add(c.id);
        });
        return next;
    }

    function getExitingOrderedCols() {
        const byId = Object.fromEntries(EXITING_COLS.map((c) => [c.id, c]));
        return exitingColOrder.map((id) => byId[id]).filter(Boolean);
    }

    function loadExitingHiddenCols() {
        try {
            const raw = localStorage.getItem(EXITING_COL_STORAGE);
            const arr = raw ? JSON.parse(raw) : [];
            const known = new Set(EXITING_COLS.map((c) => c.id));
            exitingHiddenCols = Array.isArray(arr) ? arr.filter((id) => known.has(id)) : [];
        } catch (_) {
            exitingHiddenCols = [];
        }
        return exitingHiddenCols;
    }

    function loadExitingColOrder() {
        try {
            const raw = localStorage.getItem(EXITING_COL_ORDER_STORAGE);
            const arr = raw ? JSON.parse(raw) : null;
            exitingColOrder = normalizeExitingOrder(arr);
        } catch (_) {
            exitingColOrder = exitingDefaultOrder();
        }
        return exitingColOrder;
    }

    function saveExitingColOrder(ids) {
        exitingColOrder = normalizeExitingOrder(ids);
        try {
            localStorage.setItem(EXITING_COL_ORDER_STORAGE, JSON.stringify(exitingColOrder));
        } catch (_) { /* ignore */ }
        const head = $('pscExitingHead');
        if (head) {
            // Preserve filter input values while rebuilding head
            const prevFilters = Object.create(null);
            head.querySelectorAll('.psc-exiting-filter-input').forEach((input) => {
                const id = input.getAttribute('data-col-id');
                if (id) prevFilters[id] = input.value;
            });
            head.innerHTML = buildExitingHeadHtml();
            head.querySelectorAll('.psc-exiting-filter-input').forEach((input) => {
                const id = input.getAttribute('data-col-id');
                if (id && prevFilters[id] != null) input.value = prevFilters[id];
            });
        }
        applyExitingColOrder();
        flashExitingColSave();
        renderExitingColMenus();
        if ($('pscExitingModal') && !$('pscExitingModal').hidden) {
            syncExitingModalTable();
        }
    }

    function applyExitingColOrder() {
        const order = exitingColOrder.length ? exitingColOrder : loadExitingColOrder();
        applyDataColOrder($('pscExitingTable'), order);
        applyDataColOrder($('pscExitingModalTable'), order);
        refreshExitingGroupBands();
    }

    function saveExitingHiddenCols(ids) {
        const known = new Set(EXITING_COLS.map((c) => c.id));
        exitingHiddenCols = (ids || []).filter((id) => known.has(id));
        try {
            localStorage.setItem(EXITING_COL_STORAGE, JSON.stringify(exitingHiddenCols));
        } catch (_) { /* ignore */ }
        applyExitingColHidden();
        flashExitingColSave();
        renderExitingColMenus();
    }

    function flashExitingColSave() {
        ['pscExitingColSave', 'pscExitingModalColSave'].forEach((id) => {
            const el = $(id);
            if (!el) return;
            el.hidden = false;
            el.textContent = 'Saved';
            el.classList.add('is-saved');
            window.setTimeout(() => {
                if (el.textContent === 'Saved') {
                    el.hidden = true;
                    el.classList.remove('is-saved');
                    el.textContent = '';
                }
            }, 1600);
        });
    }

    function applyExitingColHidden() {
        let style = $('pscExitingColStyle');
        if (!style) {
            style = document.createElement('style');
            style.id = 'pscExitingColStyle';
            document.head.appendChild(style);
        }
        const hidden = exitingHiddenCols.length ? exitingHiddenCols : loadExitingHiddenCols();
        style.textContent = hidden
            .map((id) => `.psc-exiting-table [data-col-id="${id}"]{display:none !important;}`)
            .join('\n');
        refreshExitingGroupBands();
        ['pscExitingColBtn', 'pscExitingModalColBtn'].forEach((id) => {
            $(id)?.classList.toggle('is-active', hidden.length > 0);
        });
    }

    function tagExitingTableColumns(table) {
        if (!table) return;
        const defaultIds = exitingDefaultOrder();
        table.querySelectorAll('thead tr, tbody tr, tfoot tr').forEach((tr) => {
            if (tr.classList.contains('psc-exiting-filter-row')) return;
            const cells = Array.from(tr.children);
            if (cells.length === 1 && cells[0].hasAttribute('colspan')) return;
            if (cells.length !== defaultIds.length) return;
            cells.forEach((cell, i) => {
                if (!cell.hasAttribute('data-col-id')) {
                    cell.setAttribute('data-col-id', defaultIds[i]);
                }
            });
        });
        applyExitingColOrder();
        applyExitingColHidden();
        applyExitingRowFilters(table);
    }

    /** Row 1 — data source bands. Follows current column order; hidden columns are not counted. */
    function exitingGroupBandsHtml() {
        const hidden = new Set(exitingHiddenCols.length ? exitingHiddenCols : loadExitingHiddenCols());
        const bands = [];
        getExitingOrderedCols().forEach((c) => {
            if (hidden.has(c.id)) return;
            const last = bands[bands.length - 1];
            if (last && last.grp === c.grp) last.n += 1;
            else bands.push({ grp: c.grp, n: 1 });
        });
        return bands.map((b) => (
            `<th class="psc-ex-grp psc-ex-g-${esc(b.grp)}" colspan="${b.n}">${esc(EXITING_GROUP_LABEL[b.grp] || b.grp)}</th>`
        )).join('');
    }

    /** Re-count band colspans after columns are hidden / reordered. */
    function refreshExitingGroupBands() {
        document.querySelectorAll('.psc-exiting-table thead tr.psc-ex-head-group').forEach((tr) => {
            tr.innerHTML = exitingGroupBandsHtml();
        });
    }

    function buildExitingHeaderRowHtml() {
        const cols = getExitingOrderedCols();
        // Description is shown as a tooltip on the column name (no separate header row)
        const cell = (c, text) => (
            `<th class="${c.numeric ? 'num ' : ''}psc-ex-g-${esc(c.grp)}" data-col-id="${esc(c.id)}" title="${esc(c.desc || c.label)}">${esc(text)}</th>`
        );
        return `<tr class="psc-ex-head-group">${exitingGroupBandsHtml()}</tr>`
            + `<tr class="rpt-header-row psc-ex-head-names">${cols.map((c) => cell(c, c.label)).join('')}</tr>`;
    }

    function buildExitingFilterRowHtml() {
        return `<tr class="rpt-filter-row psc-exiting-filter-row"${exitingFiltersOpen ? '' : ' hidden'}>${
            getExitingOrderedCols().map((c) => `
                <th data-col-id="${esc(c.id)}">
                    <div class="rpt-col-input-wrap">
                        <input type="search" class="rpt-col-input psc-exiting-filter-input"
                            data-col-id="${esc(c.id)}"
                            placeholder="Filter…"
                            autocomplete="off"
                            ${c.numeric ? 'data-numeric' : ''}>
                        <button type="button" class="rpt-col-clear psc-exiting-filter-clear" title="Clear" aria-label="Clear filter" hidden>&times;</button>
                    </div>
                </th>
            `).join('')
        }</tr>`;
    }

    function buildExitingHeadHtml() {
        return buildExitingHeaderRowHtml() + buildExitingFilterRowHtml();
    }

    function renderExitingColMenus() {
        const hidden = new Set(exitingHiddenCols);
        const order = exitingColOrder.length ? exitingColOrder : exitingDefaultOrder();
        const byId = Object.fromEntries(EXITING_COLS.map((c) => [c.id, c]));
        const html = `
            <div class="rpt-colmgr-head">
                <span class="rpt-cat-dd-header">Manage columns</span>
                <span class="rpt-colmgr-count">${EXITING_COLS.length - hidden.size} of ${EXITING_COLS.length} shown</span>
            </div>
            <p class="rpt-colmgr-hint">Drag or use arrows to reorder. Uncheck to hide. Saved in this browser.</p>
            <ul class="rpt-colmgr-list">${order.map((id, idx) => {
                const c = byId[id];
                if (!c) return '';
                return `
                <li class="rpt-colmgr-item${hidden.has(c.id) ? ' is-hidden' : ''}" data-col-item="${esc(c.id)}" draggable="true">
                    <span class="material-icons-round rpt-colmgr-grip" title="Drag to reorder">drag_indicator</span>
                    <label class="rpt-colmgr-label">
                        <input type="checkbox" data-exiting-col-toggle="${esc(c.id)}"${hidden.has(c.id) ? '' : ' checked'}>
                        <span>${esc(c.label)}</span>
                    </label>
                    <span class="rpt-colmgr-move">
                        <button type="button" data-exiting-col-move="-1" aria-label="Move up"${idx === 0 ? ' disabled' : ''}>
                            <span class="material-icons-round">keyboard_arrow_up</span>
                        </button>
                        <button type="button" data-exiting-col-move="1" aria-label="Move down"${idx === order.length - 1 ? ' disabled' : ''}>
                            <span class="material-icons-round">keyboard_arrow_down</span>
                        </button>
                    </span>
                </li>`;
            }).join('')}</ul>
            <div class="rpt-cat-dd-divider"></div>
            <button type="button" class="rpt-cat-dd-item" data-exiting-col-reset>
                <span class="material-icons-round">restart_alt</span>
                <span class="rpt-cat-dd-item-text">Reset to default</span>
            </button>`;
        ['pscExitingColMenu', 'pscExitingModalColMenu'].forEach((id) => {
            const menu = $(id);
            if (menu) menu.innerHTML = html;
        });
    }

    function setExitingFiltersOpen(open) {
        exitingFiltersOpen = !!open;
        document.querySelectorAll('.psc-exiting-filter-row').forEach((row) => {
            row.hidden = !exitingFiltersOpen;
        });
        ['pscExitingFilterBtn', 'pscExitingModalFilterBtn'].forEach((id) => {
            $(id)?.classList.toggle('is-active', exitingFiltersOpen);
        });
        if (!exitingFiltersOpen) clearExitingFilters();
        else syncExitingFilterBadge();
    }

    function exitingFilterValues(table) {
        const map = Object.create(null);
        table?.querySelectorAll('.psc-exiting-filter-input').forEach((input) => {
            const id = input.getAttribute('data-col-id');
            const v = String(input.value || '').trim().toLowerCase();
            if (id && v) map[id] = v;
            input.closest('.rpt-col-input-wrap')
                ?.querySelector('.psc-exiting-filter-clear')
                ?.toggleAttribute('hidden', !String(input.value || '').trim());
        });
        return map;
    }

    function syncExitingFilterBadge() {
        const table = $('pscExitingTable') || $('pscExitingModalTable');
        const n = Object.keys(exitingFilterValues(table)).length;
        [['pscExitingFilterBadge', 'pscExitingClearFiltersBtn'],
         ['pscExitingModalFilterBadge', 'pscExitingModalClearFiltersBtn']].forEach(([badgeId, clearId]) => {
            const badge = $(badgeId);
            const clearBtn = $(clearId);
            if (badge) {
                badge.hidden = n === 0;
                badge.textContent = String(n);
            }
            if (clearBtn) clearBtn.hidden = n === 0;
        });
    }

    function applyExitingRowFilters(table) {
        if (!table) return;
        const filters = exitingFilterValues(table);
        const active = Object.keys(filters).length > 0;
        table.querySelectorAll('tbody tr.psc-exiting-row').forEach((tr) => {
            if (!active) {
                tr.hidden = false;
                return;
            }
            let ok = true;
            Object.keys(filters).forEach((colId) => {
                if (!ok) return;
                const cell = tr.querySelector(`[data-col-id="${colId}"]`);
                const text = String(cell?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                if (!text.includes(filters[colId])) ok = false;
            });
            tr.hidden = !ok;
        });
        syncExitingFilterBadge();
    }

    function clearExitingFilters() {
        document.querySelectorAll('.psc-exiting-filter-input').forEach((input) => {
            input.value = '';
        });
        document.querySelectorAll('.psc-exiting-table').forEach((table) => applyExitingRowFilters(table));
        syncExitingFilterBadge();
    }

    function bindExitingColumnUi() {
        loadExitingHiddenCols();
        loadExitingColOrder();
        applyExitingColHidden();
        applyExitingColOrder();
        renderExitingColMenus();

        const filterRow = $('pscExitingFilterRow');
        if (filterRow) {
            const wrap = document.createElement('tbody');
            wrap.innerHTML = buildExitingFilterRowHtml();
            const next = wrap.firstElementChild;
            if (next) filterRow.replaceWith(next);
        }

        const closeAllColMenus = () => {
            [
                ['pscExitingColDropdown', 'pscExitingColMenu'],
                ['pscExitingModalColDropdown', 'pscExitingModalColMenu'],
            ].forEach(([ddId, menuId]) => {
                const dd = $(ddId);
                const menu = $(menuId);
                dd?.classList.remove('is-open');
                if (!menu) return;
                menu.classList.remove('is-ported');
                menu.style.cssText = '';
                if (dd && menu.parentElement !== dd) dd.appendChild(menu);
            });
        };

        const positionColMenu = (btn, menu) => {
            const rect = btn.getBoundingClientRect();
            const width = Math.min(320, Math.max(260, rect.width + 160));
            let left = rect.left;
            const maxLeft = window.innerWidth - width - 12;
            if (left > maxLeft) left = Math.max(12, maxLeft);
            if (left < 12) left = 12;
            let top = rect.bottom + 6;
            const maxH = Math.min(380, window.innerHeight - top - 16);
            menu.style.cssText = [
                'position:fixed',
                `top:${Math.round(top)}px`,
                `left:${Math.round(left)}px`,
                `width:${Math.round(width)}px`,
                `max-height:${Math.round(maxH)}px`,
                'right:auto',
                'display:block',
                'z-index:10050',
            ].join(';');
            menu.classList.add('is-ported');
        };

        const toggleMenu = (btnId, dropdownId) => {
            const btn = $(btnId);
            const dropdown = $(dropdownId);
            if (!btn || !dropdown) return;
            const menu = dropdown.querySelector('.psc-exiting-col-menu');
            if (!menu) return;
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const willOpen = !dropdown.classList.contains('is-open');
                closeAllColMenus();
                if (willOpen) {
                    renderExitingColMenus();
                    // Port to body so sticky table headers cannot cover the menu
                    document.body.appendChild(menu);
                    positionColMenu(btn, menu);
                    dropdown.classList.add('is-open');
                }
            });
        };
        toggleMenu('pscExitingColBtn', 'pscExitingColDropdown');
        toggleMenu('pscExitingModalColBtn', 'pscExitingModalColDropdown');

        window.addEventListener('resize', () => closeAllColMenus());
        window.addEventListener('scroll', (e) => {
            if (!document.querySelector('#pscExitingColDropdown.is-open, #pscExitingModalColDropdown.is-open')) return;
            // Keep open on menu scroll; close on page/table scroll
            if (e.target?.closest?.('.psc-exiting-col-menu')) return;
            closeAllColMenus();
        }, true);

        document.addEventListener('click', (e) => {
            if (e.target.closest('#pscExitingColDropdown')
                || e.target.closest('#pscExitingModalColDropdown')
                || e.target.closest('.psc-exiting-col-menu')) return;
            closeAllColMenus();
        });

        document.addEventListener('change', (e) => {
            const cb = e.target.closest?.('input[data-exiting-col-toggle]');
            if (!cb) return;
            e.stopPropagation();
            const id = cb.getAttribute('data-exiting-col-toggle');
            const next = exitingHiddenCols.filter((x) => x !== id);
            if (!cb.checked) next.push(id);
            // Keep at least one column visible
            if (next.length >= EXITING_COLS.length) {
                cb.checked = true;
                toast('Keep at least one column visible');
                return;
            }
            saveExitingHiddenCols(next);
        });

        document.addEventListener('click', (e) => {
            if (e.target.closest?.('[data-exiting-col-reset]')) {
                e.preventDefault();
                e.stopPropagation();
                saveExitingHiddenCols([]);
                saveExitingColOrder(exitingDefaultOrder());
                // Rebuild static header/filter rows for main + modal tables
                const head = $('pscExitingHead');
                if (head) head.innerHTML = buildExitingHeadHtml();
                closeAllColMenus();
                return;
            }
            const moveBtn = e.target.closest?.('[data-exiting-col-move]');
            if (!moveBtn) return;
            e.preventDefault();
            e.stopPropagation();
            const item = moveBtn.closest('[data-col-item]');
            const id = item?.getAttribute('data-col-item');
            const dir = parseInt(moveBtn.getAttribute('data-exiting-col-move'), 10);
            if (!id || !dir) return;
            const order = exitingColOrder.slice();
            const idx = order.indexOf(id);
            const swapWith = order[idx + dir];
            if (idx < 0 || !swapWith) return;
            saveExitingColOrder(moveIdInOrder(order, id, swapWith));
        });

        ['pscExitingColMenu', 'pscExitingModalColMenu'].forEach((menuId) => {
            const menu = $(menuId);
            if (!menu || menu.dataset.colDragBound === '1') return;
            menu.dataset.colDragBound = '1';
            bindColMgrListDrag(menu, {
                onMove: (from, to) => saveExitingColOrder(moveIdInOrder(exitingColOrder, from, to)),
            });
        });

        $('pscExitingFilterBtn')?.addEventListener('click', () => setExitingFiltersOpen(!exitingFiltersOpen));
        $('pscExitingModalFilterBtn')?.addEventListener('click', () => setExitingFiltersOpen(!exitingFiltersOpen));
        $('pscExitingClearFiltersBtn')?.addEventListener('click', () => clearExitingFilters());
        $('pscExitingModalClearFiltersBtn')?.addEventListener('click', () => clearExitingFilters());

        document.addEventListener('input', (e) => {
            const input = e.target.closest?.('.psc-exiting-filter-input');
            if (!input) return;
            const table = input.closest('table');
            applyExitingRowFilters(table);
        });
        document.addEventListener('click', (e) => {
            const clear = e.target.closest?.('.psc-exiting-filter-clear');
            if (!clear) return;
            const wrap = clear.closest('.rpt-col-input-wrap');
            const input = wrap?.querySelector('.psc-exiting-filter-input');
            if (!input) return;
            input.value = '';
            applyExitingRowFilters(input.closest('table'));
            input.focus();
        });
    }

    /** Shared Columns / Filters UI for BOM, Costing, and Additional Charges tabs. */
    function createTabColManager(cfg) {
        const cols = cfg.cols || [];
        const known = new Set(cols.map((c) => c.id));
        const defaultOrder = cols.map((c) => c.id);
        const orderStorageKey = cfg.orderStorageKey || `${cfg.storageKey}_order`;
        const state = {
            hidden: [],
            order: defaultOrder.slice(),
            filtersOpen: false,
        };
        const tableEl = () => $(cfg.tableId);
        const q = (sel, root) => (root || document).querySelector(sel);
        const qa = (sel, root) => Array.from((root || document).querySelectorAll(sel));

        function normalizeOrder(ids) {
            const seen = new Set();
            const next = [];
            (Array.isArray(ids) ? ids : []).forEach((id) => {
                if (!known.has(id) || seen.has(id)) return;
                seen.add(id);
                next.push(id);
            });
            cols.forEach((c) => {
                if (!seen.has(c.id)) next.push(c.id);
            });
            return next;
        }

        function orderedCols() {
            const byId = Object.fromEntries(cols.map((c) => [c.id, c]));
            return state.order.map((id) => byId[id]).filter(Boolean);
        }

        function loadHidden() {
            try {
                const raw = localStorage.getItem(cfg.storageKey);
                const arr = raw ? JSON.parse(raw) : [];
                state.hidden = Array.isArray(arr) ? arr.filter((id) => known.has(id)) : [];
            } catch (_) {
                state.hidden = [];
            }
            return state.hidden;
        }

        function loadOrder() {
            try {
                const raw = localStorage.getItem(orderStorageKey);
                const arr = raw ? JSON.parse(raw) : null;
                state.order = normalizeOrder(arr);
            } catch (_) {
                state.order = defaultOrder.slice();
            }
            return state.order;
        }

        function applyOrder() {
            applyDataColOrder(tableEl(), state.order);
        }

        function applyHidden() {
            let style = $(cfg.styleId);
            if (!style) {
                style = document.createElement('style');
                style.id = cfg.styleId;
                document.head.appendChild(style);
            }
            const hidden = state.hidden.length ? state.hidden : loadHidden();
            style.textContent = hidden
                .map((id) => `${cfg.tableSelector} [data-col-id="${id}"]{display:none !important;}`)
                .join('\n');
            $(cfg.colBtnId)?.classList.toggle('is-active', hidden.length > 0 || state.order.join(',') !== defaultOrder.join(','));
        }

        function flashSave() {
            const el = $(cfg.saveId);
            if (!el) return;
            el.hidden = false;
            el.textContent = 'Saved';
            el.classList.add('is-saved');
            window.setTimeout(() => {
                if (el.textContent === 'Saved') {
                    el.hidden = true;
                    el.classList.remove('is-saved');
                    el.textContent = '';
                }
            }, 1600);
        }

        function saveHidden(ids) {
            state.hidden = (ids || []).filter((id) => known.has(id));
            try {
                localStorage.setItem(cfg.storageKey, JSON.stringify(state.hidden));
            } catch (_) { /* ignore */ }
            applyHidden();
            flashSave();
            renderMenu();
        }

        function saveOrder(ids) {
            state.order = normalizeOrder(ids);
            try {
                localStorage.setItem(orderStorageKey, JSON.stringify(state.order));
            } catch (_) { /* ignore */ }
            rebuildHeaderAndFilter();
            applyOrder();
            applyHidden();
            flashSave();
            renderMenu();
        }

        function rebuildHeaderAndFilter() {
            const head = $(cfg.headId);
            if (!head) return;
            const headerRow = head.querySelector('tr.rpt-header-row') || head.querySelector('tr:not(.rpt-filter-row)');
            if (headerRow && !headerRow.classList.contains(cfg.filterRowClass)) {
                const byId = Object.create(null);
                Array.from(headerRow.children).forEach((th) => {
                    const id = th.getAttribute('data-col-id');
                    if (id) byId[id] = th;
                });
                if (Object.keys(byId).length) {
                    const frag = document.createDocumentFragment();
                    state.order.forEach((id) => {
                        if (byId[id]) frag.appendChild(byId[id]);
                    });
                    headerRow.appendChild(frag);
                }
            }
            const filterRow = head.querySelector(`.${cfg.filterRowClass}`);
            if (filterRow) filterRow.remove();
            ensureFilterRow();
        }

        function renderMenu() {
            const menu = $(cfg.menuId);
            if (!menu) return;
            const hidden = new Set(state.hidden);
            const order = state.order;
            const byId = Object.fromEntries(cols.map((c) => [c.id, c]));
            menu.innerHTML = `
                <div class="rpt-colmgr-head">
                    <span class="rpt-cat-dd-header">Manage columns</span>
                    <span class="rpt-colmgr-count">${cols.length - hidden.size} of ${cols.length} shown</span>
                </div>
                <p class="rpt-colmgr-hint">Drag or use arrows to reorder. Uncheck to hide. Saved in this browser.</p>
                <ul class="rpt-colmgr-list">${order.map((id, idx) => {
                    const c = byId[id];
                    if (!c) return '';
                    return `
                    <li class="rpt-colmgr-item${hidden.has(c.id) ? ' is-hidden' : ''}" data-col-item="${esc(c.id)}" draggable="true">
                        <span class="material-icons-round rpt-colmgr-grip" title="Drag to reorder">drag_indicator</span>
                        <label class="rpt-colmgr-label">
                            <input type="checkbox" data-tab-col-toggle="${esc(cfg.key)}" data-col-id="${esc(c.id)}"${hidden.has(c.id) ? '' : ' checked'}>
                            <span>${esc(c.label)}</span>
                        </label>
                        <span class="rpt-colmgr-move">
                            <button type="button" data-tab-col-move="${esc(cfg.key)}" data-dir="-1" aria-label="Move up"${idx === 0 ? ' disabled' : ''}>
                                <span class="material-icons-round">keyboard_arrow_up</span>
                            </button>
                            <button type="button" data-tab-col-move="${esc(cfg.key)}" data-dir="1" aria-label="Move down"${idx === order.length - 1 ? ' disabled' : ''}>
                                <span class="material-icons-round">keyboard_arrow_down</span>
                            </button>
                        </span>
                    </li>`;
                }).join('')}</ul>
                <div class="rpt-cat-dd-divider"></div>
                <button type="button" class="rpt-cat-dd-item" data-tab-col-reset="${esc(cfg.key)}">
                    <span class="material-icons-round">restart_alt</span>
                    <span class="rpt-cat-dd-item-text">Reset to default</span>
                </button>`;
        }

        function ensureFilterRow() {
            const head = $(cfg.headId);
            if (!head) return;
            let row = head.querySelector(`.${cfg.filterRowClass}`);
            if (!row) {
                const wrap = document.createElement('tbody');
                wrap.innerHTML = `<tr class="rpt-filter-row psc-exiting-filter-row ${cfg.filterRowClass}"${state.filtersOpen ? '' : ' hidden'}>${
                    orderedCols().map((c) => `
                        <th data-col-id="${esc(c.id)}">
                            <div class="rpt-col-input-wrap">
                                <input type="search" class="rpt-col-input ${cfg.filterInputClass}"
                                    data-col-id="${esc(c.id)}"
                                    placeholder="Filter…"
                                    autocomplete="off"
                                    ${c.numeric ? 'data-numeric' : ''}>
                                <button type="button" class="rpt-col-clear ${cfg.filterClearClass}" title="Clear" aria-label="Clear filter" hidden>&times;</button>
                            </div>
                        </th>
                    `).join('')
                }</tr>`;
                row = wrap.firstElementChild;
                if (row) head.appendChild(row);
            } else {
                row.hidden = !state.filtersOpen;
            }
        }

        function filterValues() {
            const table = tableEl();
            const map = Object.create(null);
            table?.querySelectorAll(`.${cfg.filterInputClass}`).forEach((input) => {
                const id = input.getAttribute('data-col-id');
                const v = String(input.value || '').trim().toLowerCase();
                if (id && v) map[id] = v;
                input.closest('.rpt-col-input-wrap')
                    ?.querySelector(`.${cfg.filterClearClass}`)
                    ?.toggleAttribute('hidden', !String(input.value || '').trim());
            });
            return map;
        }

        function syncFilterBadge() {
            const n = Object.keys(filterValues()).length;
            const badge = $(cfg.filterBadgeId);
            const clearBtn = $(cfg.clearFiltersId);
            if (badge) {
                badge.hidden = n === 0;
                badge.textContent = String(n);
            }
            if (clearBtn) clearBtn.hidden = n === 0;
        }

        function applyRowFilters() {
            const table = tableEl();
            if (!table) return;
            const filters = filterValues();
            const active = Object.keys(filters).length > 0;
            table.querySelectorAll('tbody tr').forEach((tr) => {
                if (tr.classList.contains('pwv-empty-row')) {
                    tr.hidden = false;
                    return;
                }
                if (!active) {
                    tr.hidden = false;
                    return;
                }
                let ok = true;
                Object.keys(filters).forEach((colId) => {
                    if (!ok) return;
                    const cell = tr.querySelector(`[data-col-id="${colId}"]`);
                    const text = String(cell?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                    if (!text.includes(filters[colId])) ok = false;
                });
                tr.hidden = !ok;
            });
            syncFilterBadge();
        }

        function clearFilters() {
            qa(`.${cfg.filterInputClass}`).forEach((input) => { input.value = ''; });
            applyRowFilters();
            syncFilterBadge();
        }

        function setFiltersOpen(open) {
            state.filtersOpen = !!open;
            qa(`.${cfg.filterRowClass}`).forEach((row) => { row.hidden = !state.filtersOpen; });
            $(cfg.filterBtnId)?.classList.toggle('is-active', state.filtersOpen);
            if (!state.filtersOpen) clearFilters();
            else syncFilterBadge();
        }

        function tagTable() {
            const table = tableEl();
            if (!table) return;
            ensureFilterRow();
            table.querySelectorAll('tbody tr').forEach((tr) => {
                if (tr.classList.contains('pwv-empty-row')) return;
                const cells = Array.from(tr.children);
                if (cells.length !== cols.length) return;
                cells.forEach((cell, i) => {
                    if (!cell.hasAttribute('data-col-id')) {
                        cell.setAttribute('data-col-id', cols[i].id);
                    }
                });
            });
            applyOrder();
            applyHidden();
            applyRowFilters();
        }

        function closeMenu() {
            const dd = $(cfg.dropdownId);
            const menu = $(cfg.menuId);
            dd?.classList.remove('is-open');
            if (!menu) return;
            menu.classList.remove('is-ported');
            menu.style.cssText = '';
            if (dd && menu.parentElement !== dd) dd.appendChild(menu);
        }

        function positionMenu(btn, menu) {
            const rect = btn.getBoundingClientRect();
            const width = Math.min(320, Math.max(260, rect.width + 160));
            let left = rect.left;
            const maxLeft = window.innerWidth - width - 12;
            if (left > maxLeft) left = Math.max(12, maxLeft);
            if (left < 12) left = 12;
            const top = rect.bottom + 6;
            const maxH = Math.min(380, window.innerHeight - top - 16);
            menu.style.cssText = [
                'position:fixed',
                `top:${Math.round(top)}px`,
                `left:${Math.round(left)}px`,
                `width:${Math.round(width)}px`,
                `max-height:${Math.round(maxH)}px`,
                'right:auto',
                'display:block',
                'z-index:10050',
            ].join(';');
            menu.classList.add('is-ported');
        }

        function bind() {
            loadHidden();
            loadOrder();
            applyHidden();
            applyOrder();
            renderMenu();
            ensureFilterRow();

            $(cfg.colBtnId)?.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const btn = $(cfg.colBtnId);
                const dropdown = $(cfg.dropdownId);
                const menu = $(cfg.menuId);
                if (!btn || !dropdown || !menu) return;
                const willOpen = !dropdown.classList.contains('is-open');
                if (typeof cfg.onBeforeOpen === 'function') cfg.onBeforeOpen();
                closeMenu();
                if (willOpen) {
                    renderMenu();
                    document.body.appendChild(menu);
                    positionMenu(btn, menu);
                    dropdown.classList.add('is-open');
                }
            });

            $(cfg.filterBtnId)?.addEventListener('click', () => setFiltersOpen(!state.filtersOpen));
            $(cfg.clearFiltersId)?.addEventListener('click', () => clearFilters());

            document.addEventListener('change', (e) => {
                const cb = e.target.closest?.(`input[data-tab-col-toggle="${cfg.key}"]`);
                if (!cb) return;
                e.stopPropagation();
                const id = cb.getAttribute('data-col-id');
                const next = state.hidden.filter((x) => x !== id);
                if (!cb.checked) next.push(id);
                if (next.length >= cols.length) {
                    cb.checked = true;
                    toast('Keep at least one column visible');
                    return;
                }
                saveHidden(next);
            });

            document.addEventListener('click', (e) => {
                if (e.target.closest?.(`[data-tab-col-reset="${cfg.key}"]`)) {
                    e.preventDefault();
                    e.stopPropagation();
                    saveHidden([]);
                    saveOrder(defaultOrder.slice());
                    closeMenu();
                    return;
                }
                const moveBtn = e.target.closest?.(`[data-tab-col-move="${cfg.key}"]`);
                if (!moveBtn) return;
                e.preventDefault();
                e.stopPropagation();
                const item = moveBtn.closest('[data-col-item]');
                const id = item?.getAttribute('data-col-item');
                const dir = parseInt(moveBtn.getAttribute('data-dir'), 10);
                if (!id || !dir) return;
                const idx = state.order.indexOf(id);
                const swapWith = state.order[idx + dir];
                if (idx < 0 || !swapWith) return;
                saveOrder(moveIdInOrder(state.order, id, swapWith));
            });

            const menu = $(cfg.menuId);
            if (menu && menu.dataset.colDragBound !== '1') {
                menu.dataset.colDragBound = '1';
                bindColMgrListDrag(menu, {
                    onMove: (from, to) => saveOrder(moveIdInOrder(state.order, from, to)),
                });
            }

            document.addEventListener('click', (e) => {
                if (e.target.closest(`#${cfg.dropdownId}`)
                    || e.target.closest(`#${cfg.menuId}`)
                    || e.target.closest('.psc-exiting-col-menu')) return;
                closeMenu();
            });

            document.addEventListener('input', (e) => {
                const input = e.target.closest?.(`.${cfg.filterInputClass}`);
                if (!input) return;
                applyRowFilters();
            });
            document.addEventListener('click', (e) => {
                const clear = e.target.closest?.(`.${cfg.filterClearClass}`);
                if (!clear) return;
                const wrap = clear.closest('.rpt-col-input-wrap');
                const input = wrap?.querySelector(`.${cfg.filterInputClass}`);
                if (!input) return;
                input.value = '';
                applyRowFilters();
                input.focus();
            });

            window.addEventListener('resize', () => closeMenu());
            window.addEventListener('scroll', (e) => {
                if (!q(`#${cfg.dropdownId}.is-open`)) return;
                if (e.target?.closest?.(`#${cfg.menuId}`) || e.target?.closest?.('.psc-exiting-col-menu')) return;
                closeMenu();
            }, true);
        }

        return { bind, tagTable, applyHidden, applyRowFilters, applyOrder, closeMenu };
    }

    const BOM_COLS = [
        { id: 'sno', label: '#' },
        { id: 'salordno', label: 'Sales Order' },
        { id: 'material', label: 'Material' },
        { id: 'fg_order_qty', label: 'FG Order QTY', numeric: true },
        { id: 'fg_qty_bom', label: 'FG QTY (BOM)', numeric: true },
        { id: 'required_qty_bom', label: 'Required QTY (BOM)', numeric: true },
        { id: 'consumption', label: 'CONSUMPTION', numeric: true },
        { id: 'total_req_with_cons', label: 'Total Req.Qty with Consumption', numeric: true },
        { id: 'total_so_qty', label: 'Total SO QTY', numeric: true },
        { id: 'so_wise_qty', label: 'SO Wise QTY', numeric: true },
        { id: 'so_wise_value', label: 'SO Wise Value', numeric: true },
        { id: 'waste', label: 'Waste %', numeric: true },
        { id: 'ouom', label: 'UOM' },
    ];
    const COST_COLS = [
        { id: 'sno', label: '#' },
        { id: 'quotation', label: 'Quotation' },
        { id: 'section', label: 'Section' },
        { id: 'po_mat_desc', label: 'PO Material Desc' },
        { id: 'mapped_by', label: 'Mapped By' },
        { id: 'costing_matrix', label: 'Costing Matrix' },
        { id: 'budget_cons', label: 'Budget Cons.', numeric: true },
        { id: 'budget_rate', label: 'Budget Rate', numeric: true },
        { id: 'actual_cost', label: 'Actual Cost', numeric: true },
        { id: 'variance_pct', label: 'Variance %', numeric: true },
    ];
    const CHARGES_COLS = [
        { id: 'sub', label: 'Subtotal', numeric: true },
        { id: 'discount', label: 'Discount', numeric: true },
        { id: 'freight', label: 'Freight', numeric: true },
        { id: 'moq', label: 'MOQ', numeric: true },
        { id: 'other', label: 'Other', numeric: true },
        { id: 'screen', label: 'Screen', numeric: true },
        { id: 'bank', label: 'Bank', numeric: true },
        { id: 'sgst', label: 'SGST', numeric: true },
        { id: 'cgst', label: 'CGST', numeric: true },
        { id: 'igst', label: 'IGST', numeric: true },
        { id: 'total', label: 'Total P.O Value', numeric: true },
    ];

    const closeAllTabColMenus = () => {
        bomColUi?.closeMenu?.();
        costColUi?.closeMenu?.();
        chargesColUi?.closeMenu?.();
    };

    const bomColUi = createTabColManager({
        key: 'bom',
        cols: BOM_COLS,
        storageKey: 'psc_bom_hidden_cols_v1',
        orderStorageKey: 'psc_bom_col_order_v1',
        styleId: 'pscBomColStyle',
        tableId: 'pscBomTable',
        tableSelector: '.psc-bom-table',
        headId: 'pscBomHead',
        colBtnId: 'pscBomColBtn',
        filterBtnId: 'pscBomFilterBtn',
        clearFiltersId: 'pscBomClearFiltersBtn',
        filterBadgeId: 'pscBomFilterBadge',
        saveId: 'pscBomColSave',
        dropdownId: 'pscBomColDropdown',
        menuId: 'pscBomColMenu',
        filterRowClass: 'psc-bom-filter-row',
        filterInputClass: 'psc-bom-filter-input',
        filterClearClass: 'psc-bom-filter-clear',
        onBeforeOpen: closeAllTabColMenus,
    });
    const costColUi = createTabColManager({
        key: 'cost',
        cols: COST_COLS,
        storageKey: 'psc_cost_hidden_cols_v1',
        orderStorageKey: 'psc_cost_col_order_v1',
        styleId: 'pscCostColStyle',
        tableId: 'pscCostTable',
        tableSelector: '.psc-costing-map-table',
        headId: 'pscCostHead',
        colBtnId: 'pscCostColBtn',
        filterBtnId: 'pscCostFilterBtn',
        clearFiltersId: 'pscCostClearFiltersBtn',
        filterBadgeId: 'pscCostFilterBadge',
        saveId: 'pscCostColSave',
        dropdownId: 'pscCostColDropdown',
        menuId: 'pscCostColMenu',
        filterRowClass: 'psc-cost-filter-row',
        filterInputClass: 'psc-cost-filter-input',
        filterClearClass: 'psc-cost-filter-clear',
        onBeforeOpen: closeAllTabColMenus,
    });
    const chargesColUi = createTabColManager({
        key: 'charges',
        cols: CHARGES_COLS,
        storageKey: 'psc_charges_hidden_cols_v1',
        orderStorageKey: 'psc_charges_col_order_v1',
        styleId: 'pscChargesColStyle',
        tableId: 'pscChargesTable',
        tableSelector: '.psc-charges-table',
        headId: 'pscChargesHead',
        colBtnId: 'pscChargesColBtn',
        filterBtnId: 'pscChargesFilterBtn',
        clearFiltersId: 'pscChargesClearFiltersBtn',
        filterBadgeId: 'pscChargesFilterBadge',
        saveId: 'pscChargesColSave',
        dropdownId: 'pscChargesColDropdown',
        menuId: 'pscChargesColMenu',
        filterRowClass: 'psc-charges-filter-row',
        filterInputClass: 'psc-charges-filter-input',
        filterClearClass: 'psc-charges-filter-clear',
        onBeforeOpen: closeAllTabColMenus,
    });

    function bindTabColumnUis() {
        bomColUi.bind();
        costColUi.bind();
        chargesColUi.bind();
    }

    function syncExitingModalTable() {
        const head = $('pscExitingModalHead');
        const body = $('pscExitingModalBody');
        const title = $('pscExitingModalTitle');
        if (!head || !body) return;
        head.innerHTML = buildExitingHeadHtml();

        // Full PO validation: every aside item / SO-wise row
        const packed = [];
        (asideItems || []).forEach((it) => {
            const rows = Array.isArray(it.rows) ? it.rows : [];
            rows.forEach((r) => packed.push({ item: it, row: r }));
        });
        if (!packed.length && Array.isArray(validatePayload?.records)) {
            validatePayload.records.forEach((r) => packed.push({ item: null, row: r }));
        }
        modalExitingRows = packed.map((p) => p.row);
        const allRows = packed.map((x) => x.row);
        // Classic block first: SUB-TOTAL → charges → TOTAL, then data rows
        body.innerHTML = packed.length
            ? (() => {
                const totals = exitingFooterTotals(allRows, null, allRows);
                const summary = buildExitingSummaryBlockHtml(totals);
                const data = packed.map((p, i) => buildExitingRowHtml(p.row, i, p.item, allRows)).join('');
                return summary + data;
            })()
            : '<tr class="pwv-empty-row"><td colspan="34">No exiting view data for this PO.</td></tr>';
        // Modal footer: totals across every PO item / SO row
        fillExitingFooter($('pscExitingModalFoot'), allRows, null, allRows);
        tagExitingTableColumns($('pscExitingModalTable'));

        if (title) {
            const n = packed.length;
            title.textContent = activePo
                ? `Exiting view · PO ${activePo} · ${n} row${n === 1 ? '' : 's'}`
                : 'Exiting view';
        }
        fillExitingModalHeaderMetrics();
    }

    /** Header metric cards in Exiting view — same values as detail metric row (PO rollup). */
    function fillExitingModalHeaderMetrics() {
        const items = Array.isArray(asideItems) ? asideItems : [];
        const active = items.find((it) => it.key === activeItemKey) || items[0] || null;
        // Prefer active item (matches detail cards); else roll up all PO items
        let poQty = 0;
        let bomQty = 0;
        let poRate = 0;
        let costRate = 0;
        let costN = 0;
        let costQty = 0; // qty-weighted average costing rate across PO items
        let uom = '';
        if (active && items.length <= 1) {
            poQty = Number(active.po_qty) || 0;
            bomQty = Number(active.bom_qty) || 0;
            poRate = Number(active.po_rate) || 0;
            costRate = Number(active.avg_costing_rate) || 0;
            costN = costRate > 0 ? 1 : 0;
            uom = String(active.uom || '').trim();
        } else if (items.length) {
            items.forEach((it) => {
                poQty += Number(it.po_qty) || 0;
                bomQty += Number(it.bom_qty) || 0;
                const cr = Number(it.avg_costing_rate) || 0;
                const itemQty = Number(it.po_qty) || 0;
                if (cr > 0 && itemQty > 0) {
                    costRate += cr * itemQty;
                    costQty += itemQty;
                }
                if (!uom && it.uom) uom = String(it.uom).trim();
            });
            // Weighted PO rate by qty when multiple items
            let rateAmt = 0;
            let rateQty = 0;
            items.forEach((it) => {
                const q = Number(it.po_qty) || 0;
                const r = Number(it.po_rate) || 0;
                if (q > 0 && r > 0) {
                    rateAmt += r * q;
                    rateQty += q;
                }
            });
            poRate = rateQty > 0 ? (rateAmt / rateQty) : (Number(active?.po_rate) || 0);
            costRate = costQty > 0 ? (costRate / costQty) : 0;
        } else if (active) {
            poQty = Number(active.po_qty) || 0;
            bomQty = Number(active.bom_qty) || 0;
            poRate = Number(active.po_rate) || 0;
            costRate = Number(active.avg_costing_rate) || 0;
            uom = String(active.uom || '').trim();
        }
        const qtyVar = Number((poQty - bomQty).toFixed(3));
        const qtyVarPct = bomQty ? Number(((qtyVar / bomQty) * 100).toFixed(2)) : 0;
        const unit = uom || '—';
        const sign = qtyVar > 0 ? '+' : '';
        if ($('pscExMetPoQty')) $('pscExMetPoQty').textContent = `${qty(poQty)} ${unit}`;
        if ($('pscExMetBom')) $('pscExMetBom').textContent = `${qty(bomQty)} ${unit}`;
        if ($('pscExMetVar')) {
            $('pscExMetVar').textContent = `${sign}${qty(qtyVar)} ${unit} (${sign}${num(qtyVarPct)}%)`;
            $('pscExMetVar').classList.toggle('is-warn', qtyVar < 0);
        }
        if ($('pscExMetPoRate')) $('pscExMetPoRate').textContent = `${money(poRate)} / ${unit}`;
        if ($('pscExMetCostRate')) $('pscExMetCostRate').textContent = `${money(costRate)} / ${unit}`;
    }

    function openExitingViewModal() {
        if (!activePo) {
            toast('Load a purchase order first');
            return;
        }
        // Full exiting table (SUB-TOTAL / charges / TOTAL + rows) — modal only
        syncExitingModalTable();
        const modal = $('pscExitingModal');
        if (!modal) return;
        if (modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }
        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('psc-exiting-modal-open');
        requestAnimationFrame(() => modal.classList.add('is-open'));
    }

    function closeExitingViewModal() {
        const modal = $('pscExitingModal');
        if (!modal) return;
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('psc-exiting-modal-open');
        window.setTimeout(() => {
            if (!modal.classList.contains('is-open')) modal.hidden = true;
        }, 180);
        closeFormulaPop();
    }

    /** PO-level rollup used by Overall Summary (and header metrics). */
    function computeOverallPoRollup() {
        const items = Array.isArray(asideItems) ? asideItems : [];
        let poQty = 0;
        let bomQty = 0;
        let costRateSum = 0; // Σ (item costing rate × item PO qty)
        let costQtySum = 0;
        let rateAmt = 0;
        let rateQty = 0;
        let uom = '';
        let validCount = 0;
        let mappingCount = 0;
        let reviewCount = 0;
        items.forEach((it) => {
            poQty += Number(it.po_qty) || 0;
            bomQty += Number(it.bom_qty) || 0;
            const cr = Number(it.avg_costing_rate) || 0;
            const itemQty = Number(it.po_qty) || 0;
            if (cr > 0 && itemQty > 0) {
                costRateSum += cr * itemQty;
                costQtySum += itemQty;
            }
            const q = Number(it.po_qty) || 0;
            const r = Number(it.po_rate) || 0;
            if (q > 0 && r > 0) {
                rateAmt += r * q;
                rateQty += q;
            }
            if (!uom && it.uom) uom = String(it.uom).trim();
            const key = it?.status?.key || 'ok';
            if (key === 'mapping') mappingCount += 1;
            else if (key === 'warn' || key === 'fail') reviewCount += 1;
            else validCount += 1;
        });
        const poRate = rateQty > 0 ? (rateAmt / rateQty) : 0;
        const costRate = costQtySum > 0 ? (costRateSum / costQtySum) : 0;
        const qtyVar = Number((poQty - bomQty).toFixed(3));
        const qtyVarPct = bomQty ? Number(((qtyVar / bomQty) * 100).toFixed(2)) : 0;
        let overallKey = 'ok';
        let overallLabel = 'Valid';
        let overallCls = 'is-ok';
        if (mappingCount > 0) {
            overallKey = 'mapping';
            overallLabel = 'Mapping Required';
            overallCls = 'is-mapping';
        } else if (reviewCount > 0) {
            overallKey = 'warn';
            overallLabel = 'Need to Review';
            overallCls = 'is-warn';
        }
        return {
            items, poQty, bomQty, poRate, costRate, qtyVar, qtyVarPct,
            uom: uom || 'EA',
            validCount, mappingCount, reviewCount,
            overallKey, overallLabel, overallCls,
        };
    }

    function overallDiffMeta(left, right) {
        const a = Number(left) || 0;
        const b = Number(right) || 0;
        const diff = Number((a - b).toFixed(3));
        const pct = b ? Number(((diff / b) * 100).toFixed(2)) : (a ? 100 : 0);
        const ok = diff >= -0.0001;
        const sign = diff > 0 ? '+' : '';
        return {
            diff,
            pct,
            ok,
            diffTxt: `${sign}${qty(diff)}`,
            pctTxt: `${sign}${num(pct)}%`,
            result: ok ? (Math.abs(diff) < 0.0001 ? 'Match' : 'Surplus') : 'Shortage',
            badgeCls: ok ? (Math.abs(diff) < 0.0001 ? 'is-valid' : 'is-valid') : 'is-fail',
            warnCls: ok ? '' : 'is-warn-val',
        };
    }

    function destroyOverallCharts() {
        Object.keys(overallCharts).forEach((k) => {
            if (overallCharts[k]) {
                try { overallCharts[k].destroy(); } catch (_) { /* ignore */ }
                overallCharts[k] = null;
            }
        });
    }

    function makeOverallChart(key, canvasId, config) {
        if (typeof Chart === 'undefined') return null;
        const canvas = $(canvasId);
        if (!canvas) return null;
        if (overallCharts[key]) {
            try { overallCharts[key].destroy(); } catch (_) { /* ignore */ }
            overallCharts[key] = null;
        }
        overallCharts[key] = new Chart(canvas, config);
        return overallCharts[key];
    }

    /** Pack every aside SO-wise row with metrics for Overall Summary compares. */
    function packOverallCompareRows() {
        const packed = [];
        (asideItems || []).forEach((it) => {
            const rows = Array.isArray(it.rows) ? it.rows : [];
            const all = rows.length ? rows : [];
            all.forEach((r) => {
                const m = computeExitingRowMetrics(r, it, all);
                const gross = positiveNum(r.gross) ?? positiveNum(r.net) ?? positiveNum(r.budgeted_cons);
                const zcostQty = (gross != null && Number(m.fgQty) > 0)
                    ? Number((Number(m.fgQty) * gross).toFixed(4))
                    : null;
                packed.push({ item: it, row: r, m, zcostQty, gross });
            });
        });
        if (!packed.length && Array.isArray(validatePayload?.records)) {
            const all = validatePayload.records.filter((r) => String(r.row_kind || '').toLowerCase() !== 'footer');
            all.forEach((r) => {
                const m = computeExitingRowMetrics(r, null, all);
                const gross = positiveNum(r.gross) ?? positiveNum(r.net) ?? positiveNum(r.budgeted_cons);
                const zcostQty = (gross != null && Number(m.fgQty) > 0)
                    ? Number((Number(m.fgQty) * gross).toFixed(4))
                    : null;
                packed.push({ item: null, row: r, m, zcostQty, gross });
            });
        }
        return packed;
    }

    function fillOverallSummaryModal() {
        const rollup = computeOverallPoRollup();
        const unit = rollup.uom || '—';
        const sign = rollup.qtyVar > 0 ? '+' : '';
        if ($('pscOverallSummaryTitle')) {
            $('pscOverallSummaryTitle').textContent = activePo
                ? `Overall Summary · PO ${activePo}`
                : 'Overall Summary';
        }
        if ($('pscOverallSummaryBadge')) {
            $('pscOverallSummaryBadge').textContent = rollup.overallLabel;
            $('pscOverallSummaryBadge').className = `pwv-result-badge ${rollup.overallCls}`;
        }
        if ($('pscOverallHeroSub')) {
            $('pscOverallHeroSub').textContent = activePo
                ? `${rollup.items.length} item${rollup.items.length === 1 ? '' : 's'} · ${unit} · coverage & value mix`
                : 'PO rollup · coverage · value mix';
        }
        if ($('pscOsMetPoQty')) $('pscOsMetPoQty').textContent = `${qty(rollup.poQty)} ${unit}`;
        if ($('pscOsMetBom')) $('pscOsMetBom').textContent = `${qty(rollup.bomQty)} ${unit}`;
        if ($('pscOsMetVar')) {
            $('pscOsMetVar').textContent = `${sign}${qty(rollup.qtyVar)} ${unit} (${sign}${num(rollup.qtyVarPct)}%)`;
            $('pscOsMetVar').classList.toggle('is-warn', rollup.qtyVar < 0);
            $('pscOsMetVar')?.closest('.psc-overall-kpi')?.classList.toggle('is-warn', rollup.qtyVar < 0);
        }
        if ($('pscOsMetPoRate')) $('pscOsMetPoRate').textContent = `${money(rollup.poRate)} / ${unit}`;
        if ($('pscOsMetCostRate')) $('pscOsMetCostRate').textContent = `${money(rollup.costRate)} / ${unit}`;

        const coverPctUi = rollup.bomQty > 0
            ? Math.max(0, Math.min(100, Number(((rollup.poQty / rollup.bomQty) * 100).toFixed(1))))
            : (rollup.poQty > 0 ? 100 : 0);
        if ($('pscOsCoverPct')) $('pscOsCoverPct').textContent = `${coverPctUi}%`;
        if ($('pscOsCoverPo')) $('pscOsCoverPo').textContent = `${qty(rollup.poQty)} ${unit}`;
        if ($('pscOsCoverBom')) $('pscOsCoverBom').textContent = `${qty(rollup.bomQty)} ${unit}`;
        if ($('pscOsCoverFill')) {
            $('pscOsCoverFill').style.width = `${coverPctUi}%`;
            $('pscOsCoverFill').classList.toggle('is-short', rollup.qtyVar < 0);
            $('pscOsCoverFill').classList.toggle('is-over', rollup.qtyVar > 0);
        }

        const summary = chargesSummary || validatePayload?.summary || {};
        const totValue = summary.total_po_value ?? summary.grand_total ?? summary.sub_total;
        const itemTotal = Math.max(1, rollup.validCount + rollup.mappingCount + rollup.reviewCount);
        const validPct = Math.round((rollup.validCount / itemTotal) * 100);
        const mapPct = Math.round((rollup.mappingCount / itemTotal) * 100);
        const revPct = Math.max(0, 100 - validPct - mapPct);
        if ($('pscOverallStatusRow')) {
            $('pscOverallStatusRow').innerHTML = `
                <div class="psc-overall-status-mix" aria-hidden="true">
                    <span class="is-ok" style="width:${validPct}%"></span>
                    <span class="is-map" style="width:${mapPct}%"></span>
                    <span class="is-rev" style="width:${revPct}%"></span>
                </div>
                <div class="psc-overall-status-pills">
                    <span class="psc-overall-pill is-ok">
                        <span class="material-icons-round" aria-hidden="true">check_circle</span>
                        Valid <b>${rollup.validCount}</b>
                    </span>
                    <span class="psc-overall-pill is-map">
                        <span class="material-icons-round" aria-hidden="true">error</span>
                        Mapping <b>${rollup.mappingCount}</b>
                    </span>
                    <span class="psc-overall-pill is-rev">
                        <span class="material-icons-round" aria-hidden="true">warning</span>
                        Review <b>${rollup.reviewCount}</b>
                    </span>
                    <span class="psc-overall-pill is-val">
                        <span class="material-icons-round" aria-hidden="true">payments</span>
                        Total value <b>${money(totValue)}</b>
                    </span>
                </div>`;
        }

        const packed = packOverallCompareRows();
        destroyOverallCharts();

        // —— 1) BOM Coverage — doughnut: covered vs gap ——
        const bomDiff = overallDiffMeta(rollup.poQty, rollup.bomQty);
        const bomCovered = Math.min(Math.max(0, rollup.poQty), Math.max(0, rollup.bomQty));
        const bomGap = Math.abs(Number(bomDiff.diff) || 0);
        const bomTone = bomDiff.ok ? '#22c55e' : '#ef4444';
        const bomGapLabel = bomDiff.result;
        const coverPct = rollup.bomQty > 0
            ? Number(((bomCovered / rollup.bomQty) * 100).toFixed(1))
            : (rollup.poQty > 0 ? 100 : 0);
        makeOverallChart('bom', 'pscOsChartBom', {
            type: 'doughnut',
            data: {
                labels: ['Covered by PO', bomGapLabel],
                datasets: [{
                    data: [
                        Math.max(bomCovered, 0.0001),
                        Math.max(bomGap, 0.0001),
                    ],
                    backgroundColor: ['#3b82f6', bomTone],
                    borderWidth: 0,
                    hoverOffset: 6,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '66%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => ` ${ctx.label}: ${Number(ctx.raw || 0).toLocaleString('en-IN')} ${unit}`,
                        },
                    },
                },
            },
        });
        setChartLegend('pscOsLegendBom', [
            { color: '#22c55e', label: 'PO Qty', value: `${qty(rollup.poQty)} ${unit}` },
            { color: '#8b5cf6', label: 'BOM Qty', value: `${qty(rollup.bomQty)} ${unit}` },
            { color: '#3b82f6', label: 'Coverage', value: `${coverPct}%` },
            {
                color: bomTone,
                label: bomGapLabel,
                value: `${bomDiff.diffTxt} (${bomDiff.pctTxt})`,
            },
        ]);

        // —— 2) zCOST Demand Gap — horizontal bar (PO vs zCOST demand) ——
        let totZ = 0;
        let zKnown = false;
        (rollup.items || []).forEach((it) => {
            const itemPacked = packed.filter((p) => (p.item?.key || String(p.m.poItem || '')) === it.key
                || String(p.m.poItem || '') === String(it.po_item || ''));
            itemPacked.forEach((p) => {
                if (p.zcostQty == null) return;
                totZ += Number(p.zcostQty) || 0;
                zKnown = true;
            });
        });
        const zDiff = zKnown ? overallDiffMeta(rollup.poQty, totZ) : null;
        const zPo = Math.max(0, Number(rollup.poQty) || 0);
        const zDem = zKnown ? Math.max(0, totZ) : 0;
        makeOverallChart('zcost', 'pscOsChartZcost', {
            type: 'bar',
            data: {
                labels: ['PO Order Qty', 'zCOST Demand'],
                datasets: [{
                    label: 'Qty',
                    data: [zPo || 0.0001, zDem || 0.0001],
                    backgroundColor: ['#0ea5e9', '#f59e0b'],
                    borderRadius: 10,
                    borderSkipped: false,
                    maxBarThickness: 42,
                }],
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => ` ${Number(ctx.raw || 0).toLocaleString('en-IN')} ${unit}`,
                        },
                    },
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        grid: { color: 'rgba(148,163,184,.25)' },
                        ticks: { font: { size: 10 } },
                    },
                    y: {
                        grid: { display: false },
                        ticks: { font: { weight: '700', size: 11 } },
                    },
                },
            },
        });
        setChartLegend('pscOsLegendZcost', [
            { color: '#0ea5e9', label: 'PO Order Qty', value: `${qty(zPo)} ${unit}` },
            { color: '#f59e0b', label: 'zCOST Demand', value: zKnown ? `${qty(totZ)} ${unit}` : '—' },
            {
                color: zDiff ? (zDiff.ok ? '#22c55e' : '#ef4444') : '#94a3b8',
                label: zDiff ? `Gap · ${zDiff.result}` : 'No zCOST',
                value: zDiff ? `${zDiff.diffTxt} (${zDiff.pctTxt})` : '—',
            },
        ]);

        // —— 3) Sales Value vs Qty — mixed: SO-wise qty bars + value line ——
        const salesMap = new Map();
        packed.forEach((p) => {
            const so = String(p.m.saleOrder || '').trim() || '—';
            if (!salesMap.has(so)) {
                salesMap.set(so, { so, fgQty: 0, soWiseQty: 0, soWiseVal: 0 });
            }
            const g = salesMap.get(so);
            g.fgQty += Number(p.m.fgQty) || 0;
            g.soWiseQty += Number(p.m.soWiseQty) || 0;
            g.soWiseVal += Number(p.m.soWiseVal) || 0;
        });
        const salesRows = Array.from(salesMap.values());
        const salesLabels = salesRows.length ? salesRows.map((g) => g.so) : ['—'];
        const salesSoQty = salesRows.length ? salesRows.map((g) => g.soWiseQty) : [0];
        const salesFg = salesRows.length ? salesRows.map((g) => g.fgQty) : [0];
        const salesVal = salesRows.length ? salesRows.map((g) => g.soWiseVal) : [0];
        const salesValTot = salesRows.reduce((s, g) => s + (Number(g.soWiseVal) || 0), 0);
        const salesSoQtyTot = salesRows.reduce((s, g) => s + (Number(g.soWiseQty) || 0), 0);
        const salesFgTot = salesRows.reduce((s, g) => s + (Number(g.fgQty) || 0), 0);
        const avgValPerUnit = salesSoQtyTot > 0
            ? Number((salesValTot / salesSoQtyTot).toFixed(4))
            : 0;
        makeOverallChart('sales', 'pscOsChartSales', {
            type: 'bar',
            data: {
                labels: salesLabels,
                datasets: [
                    {
                        type: 'bar',
                        label: 'SO Wise Qty',
                        data: salesSoQty,
                        backgroundColor: '#22c55e',
                        borderRadius: 8,
                        borderSkipped: false,
                        maxBarThickness: 36,
                        yAxisID: 'y',
                        order: 2,
                    },
                    {
                        type: 'bar',
                        label: 'FG Qty',
                        data: salesFg,
                        backgroundColor: 'rgba(6,182,212,0.45)',
                        borderRadius: 8,
                        borderSkipped: false,
                        maxBarThickness: 36,
                        yAxisID: 'y',
                        order: 3,
                    },
                    {
                        type: 'line',
                        label: 'SO Wise Value',
                        data: salesVal,
                        borderColor: '#ea580c',
                        backgroundColor: '#ea580c',
                        pointBackgroundColor: '#ea580c',
                        pointRadius: 4,
                        pointHoverRadius: 6,
                        tension: 0.25,
                        yAxisID: 'y1',
                        order: 1,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom',
                        labels: { boxWidth: 12, font: { size: 10, weight: '700' } },
                    },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => {
                                const v = Number(ctx.raw || 0);
                                if (ctx.dataset.yAxisID === 'y1') return ` ${ctx.dataset.label}: ${money(v)}`;
                                return ` ${ctx.dataset.label}: ${v.toLocaleString('en-IN')}`;
                            },
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { font: { weight: '700', size: 10 } },
                    },
                    y: {
                        beginAtZero: true,
                        position: 'left',
                        title: { display: true, text: 'Qty', font: { size: 10, weight: '700' } },
                        grid: { color: 'rgba(148,163,184,.25)' },
                        ticks: { font: { size: 10 } },
                    },
                    y1: {
                        beginAtZero: true,
                        position: 'right',
                        title: { display: true, text: 'Value', font: { size: 10, weight: '700' } },
                        grid: { drawOnChartArea: false },
                        ticks: {
                            font: { size: 10 },
                            callback: (v) => Number(v).toLocaleString('en-IN'),
                        },
                    },
                },
            },
        });
        setChartLegend('pscOsLegendSales', [
            { color: '#22c55e', label: 'SO Wise Qty', value: qty(salesSoQtyTot) },
            { color: '#06b6d4', label: 'FG Qty', value: qty(salesFgTot) },
            { color: '#ea580c', label: 'SO Wise Value', value: money(salesValTot) },
            { color: '#64748b', label: 'Avg / unit', value: avgValPerUnit ? money(avgValPerUnit) : '—' },
        ]);

        // —— 4) Quotation Value Share — doughnut of SO-wise value by quote ——
        const quoteMap = new Map();
        packed.forEach((p) => {
            const q = String(
                p.m.quotation
                || p.row.costing_quotation_no
                || p.row.matched_quotation
                || ''
            ).trim() || '—';
            if (!quoteMap.has(q)) {
                quoteMap.set(q, { q, soWiseQty: 0, soWiseVal: 0, lines: 0 });
            }
            const g = quoteMap.get(q);
            g.soWiseQty += Number(p.m.soWiseQty) || 0;
            g.soWiseVal += Number(p.m.soWiseVal) || 0;
            g.lines += 1;
        });
        const quoteRows = Array.from(quoteMap.values()).sort((a, b) => b.soWiseVal - a.soWiseVal);
        const quoteLabels = quoteRows.length ? quoteRows.map((g) => g.q) : ['—'];
        const quoteVals = quoteRows.length ? quoteRows.map((g) => Math.max(0, Number(g.soWiseVal) || 0)) : [0];
        const quoteValTot = quoteVals.reduce((s, v) => s + v, 0);
        const quoteQtyTot = quoteRows.reduce((s, g) => s + (Number(g.soWiseQty) || 0), 0);
        const quotePalette = ['#6366f1', '#14b8a6', '#f59e0b', '#ec4899', '#0ea5e9', '#84cc16', '#a855f7', '#f97316'];
        const quoteColors = quoteLabels.map((_, i) => quotePalette[i % quotePalette.length]);
        makeOverallChart('quote', 'pscOsChartQuote', {
            type: 'doughnut',
            data: {
                labels: quoteLabels,
                datasets: [{
                    data: quoteValTot > 0 ? quoteVals.map((v) => Math.max(v, 0.0001)) : [1],
                    backgroundColor: quoteColors,
                    borderWidth: 0,
                    hoverOffset: 6,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '58%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => {
                                const v = Number(ctx.raw || 0);
                                const pct = quoteValTot > 0 ? ((v / quoteValTot) * 100).toFixed(1) : '0';
                                return ` ${ctx.label}: ${money(v)} (${pct}%)`;
                            },
                        },
                    },
                },
            },
        });
        const quoteLegend = quoteRows.length
            ? quoteRows.slice(0, 4).map((g, i) => {
                const pct = quoteValTot > 0
                    ? `${((Number(g.soWiseVal) / quoteValTot) * 100).toFixed(1)}%`
                    : '0%';
                return {
                    color: quoteColors[i],
                    label: g.q,
                    value: `${money(g.soWiseVal)} · ${pct}`,
                };
            })
            : [{ color: '#94a3b8', label: 'No quotation', value: '—' }];
        if (quoteRows.length > 4) {
            quoteLegend.push({
                color: '#64748b',
                label: `+${quoteRows.length - 4} more`,
                value: money(quoteValTot),
            });
        } else {
            quoteLegend.push({
                color: '#0f766e',
                label: 'Total Value',
                value: money(quoteValTot),
            });
            quoteLegend.push({
                color: '#64748b',
                label: 'SO Wise Qty',
                value: qty(quoteQtyTot),
            });
        }
        setChartLegend('pscOsLegendQuote', quoteLegend);
    }

    function openOverallSummaryModal() {
        if (!activePo) {
            toast('Load a purchase order first');
            return;
        }
        fillOverallSummaryModal();
        const modal = $('pscOverallSummaryModal');
        if (!modal) return;
        if (modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }
        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('psc-overall-modal-open');
        requestAnimationFrame(() => {
            modal.classList.add('is-open');
            Object.values(overallCharts).forEach((ch) => {
                try { ch?.resize?.(); } catch (_) { /* ignore */ }
            });
        });
    }

    function closeOverallSummaryModal() {
        const modal = $('pscOverallSummaryModal');
        if (!modal) return;
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('psc-overall-modal-open');
        window.setTimeout(() => {
            if (!modal.classList.contains('is-open')) {
                modal.hidden = true;
                destroyOverallCharts();
            }
        }, 180);
    }

    function syncItemActions() {
        const inDetail = page.classList.contains('is-psc-detail') && !!activePo;
        const viewBtn = $('pscExitingViewBtn');
        const overallBtn = $('pscOverallSummaryBtn');
        const pdfBtn = $('pscOpenPdfBtn');
        const remarksBtn = $('pscRemarksBtn');
        const esignBtn = $('pscEsignBtn');
        const sentBtn = $('pscSentBtn');
        if (viewBtn) {
            viewBtn.disabled = !inDetail;
            viewBtn.title = inDetail
                ? 'Open Exiting view (full PO table, all items) in a modal'
                : 'Load a purchase order first';
        }
        if (overallBtn) {
            overallBtn.disabled = !inDetail;
            overallBtn.title = inDetail
                ? 'Open overall PO summary in a modal'
                : 'Load a purchase order first';
        }
        if (pdfBtn) {
            pdfBtn.disabled = !inDetail;
            pdfBtn.title = inDetail ? 'Open PO PDF in a new tab' : 'Load a purchase order first';
        }
        if (remarksBtn) {
            const ok = inDetail && cfg.canValidate;
            remarksBtn.disabled = !ok;
            remarksBtn.title = !cfg.canValidate
                ? 'Remarks permission required'
                : (inDetail ? 'Status & Remarks' : 'Load a purchase order first');
        }
        if (esignBtn) {
            const ok = inDetail && cfg.canEsign;
            esignBtn.disabled = !ok;
            esignBtn.title = !cfg.canEsign
                ? 'eSign permission required'
                : (inDetail ? 'Open PO E-Signature' : 'Load a purchase order first');
        }
        if (sentBtn) {
            const ok = inDetail && cfg.canEsign;
            sentBtn.disabled = !ok;
            sentBtn.title = !cfg.canEsign
                ? 'eSign / send permission required'
                : (inDetail ? 'Send this PO to a user' : 'Load a purchase order first');
        }
    }

    function openPdfTab() {
        if (!activePo) {
            toast('Load a purchase order first');
            return;
        }
        const url = pdfUrlFor(activePo);
        if (!url) {
            toast('Unable to build PDF URL');
            return;
        }
        window.open(url, '_blank', 'noopener');
    }

    function openWorkbenchAction(action) {
        if (!activePo) {
            toast('Load a purchase order first');
            return;
        }
        if ((action === 'esign' || action === 'sent') && !cfg.canEsign) {
            toast('You do not have eSign access');
            return;
        }
        if ((action === 'remarks' || action === 'validate') && !cfg.canValidate) {
            toast('You do not have Remarks access');
            return;
        }
        const url = workbenchUrl(activePo, action);
        window.open(url, '_blank', 'noopener');
    }

    function normalizeMat(mat) {
        const m = String(mat || 'all').toLowerCase();
        return (m === 'fabric' || m === 'trims') ? m : 'all';
    }

    function selectedMat() {
        return normalizeMat(matCat || $('pscMat')?.value || 'all');
    }

    function setMat(mat, opts = {}) {
        matCat = normalizeMat(mat);
        if ($('pscMat')) $('pscMat').value = matCat;
        document.querySelectorAll('.psc-lk-mat').forEach((btn) => {
            const on = btn.getAttribute('data-mat') === matCat;
            btn.classList.toggle('on', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.querySelectorAll('input[name="psc_hdr_mat"]').forEach((radio) => {
            radio.checked = radio.value === matCat;
        });
        if (opts.reload && activePo) {
            void openPo(activePo);
        } else if (activePo) {
            setUrlPo(activePo);
        }
    }

    function parseBrandCodes(raw) {
        return String(raw || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    function hdrBrandCheckboxes() {
        return Array.from(document.querySelectorAll('#pscHdrBrandDropdown .po-multi-checkbox'));
    }

    function updateHdrBrandTriggerUI(selected) {
        const labelEl = $('pscHdrBrandLabel');
        const badgeEl = $('pscHdrBrandBadge');
        const codes = Array.isArray(selected) ? selected : parseBrandCodes(selected);
        if (codes.length === 0) {
            if (labelEl) labelEl.textContent = 'All Brands';
            if (badgeEl) { badgeEl.style.display = 'none'; badgeEl.textContent = '0'; }
            return;
        }
        if (codes.length === 1) {
            const cb = hdrBrandCheckboxes().find((c) => c.value === codes[0]);
            const name = cb?.closest('.po-multi-item')?.querySelector('.po-multi-item-name')?.textContent || codes[0];
            if (labelEl) labelEl.textContent = name;
            if (badgeEl) { badgeEl.style.display = 'inline-flex'; badgeEl.textContent = '1'; }
            return;
        }
        if (labelEl) labelEl.textContent = `${codes.length} Brands Selected`;
        if (badgeEl) { badgeEl.style.display = 'inline-flex'; badgeEl.textContent = String(codes.length); }
    }

    function syncHdrBrandUi(codesOrCsv, _name) {
        const codes = Array.isArray(codesOrCsv) ? codesOrCsv : parseBrandCodes(codesOrCsv);
        const val = codes.join(',');
        if ($('pscHdrBrand')) $('pscHdrBrand').value = val;
        hdrBrandCheckboxes().forEach((cb) => {
            cb.checked = codes.includes(cb.value);
            cb.closest('.po-multi-item')?.classList.toggle('is-checked', cb.checked);
        });
        const countInfo = $('pscHdrBrandCountInfo');
        const all = hdrBrandCheckboxes();
        if (countInfo) countInfo.textContent = `${codes.length} of ${all.length} selected`;
        updateHdrBrandTriggerUI(codes);
        // Keep lookup brand in sync (comma CSV for multi)
        if ($('pscLkBrand')) $('pscLkBrand').value = val;
        if ($('pscLkBrandLabel')) {
            if (codes.length === 0) $('pscLkBrandLabel').textContent = 'All Brands';
            else if (codes.length === 1) {
                const opt = document.querySelector(`#pscLkBrandList .psc-lk-dd-option[data-code="${codes[0].replace(/"/g, '')}"]`);
                $('pscLkBrandLabel').textContent = opt?.querySelector('.psc-lk-dd-name')?.textContent || codes[0];
            } else {
                $('pscLkBrandLabel').textContent = `${codes.length} Brands Selected`;
            }
        }
        document.querySelectorAll('#pscLkBrandList .psc-lk-dd-option').forEach((opt) => {
            const code = String(opt.getAttribute('data-code') || '');
            const on = codes.length === 0 ? code === '' : codes.includes(code);
            opt.classList.toggle('is-checked', on);
            opt.setAttribute('aria-selected', on ? 'true' : 'false');
        });
    }

    function syncListHeaderFilters() {
        document.querySelectorAll('input[name="psc_hdr_mat"]').forEach((radio) => {
            radio.checked = radio.value === selectedMat();
        });
        syncHdrBrandUi(selectedBrand());
        if ($('pscHdrListPo') && listPoFilter) {
            $('pscHdrListPo').value = listPoFilter;
        }
    }

    function applyHeaderListFilters(opts = {}) {
        const po = digits($('pscHdrListPo')?.value || '').slice(0, 10);
        const brand = String($('pscHdrBrand')?.value || '').trim();
        listBrand = brand;
        if (opts.openPo && po) {
            void openPo(po);
            return;
        }
        void fetchList({ page: 1, po, brand, resetCache: true });
    }

    function bindLookupBrandDropdown() {
        const dd = $('pscLkBrandDropdown');
        if (!dd) return;
        const trigger = $('pscLkBrandTrigger');
        const menu = $('pscLkBrandMenu');
        const hiddenInput = $('pscLkBrand');
        const labelEl = $('pscLkBrandLabel');
        const searchInput = $('pscLkBrandSearch');
        const searchClear = $('pscLkBrandSearchClear');
        const options = () => Array.from(dd.querySelectorAll('.psc-lk-dd-option'));

        function selectBrand(code, name, { close = true } = {}) {
            const val = String(code || '').trim();
            if (hiddenInput) hiddenInput.value = val;
            if (labelEl) labelEl.textContent = val ? (name || val) : 'All Brands';
            options().forEach((opt) => {
                const on = String(opt.getAttribute('data-code') || '') === val;
                opt.classList.toggle('is-checked', on);
                opt.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            listBrand = val;
            syncHdrBrandUi(val, name || (val ? val : 'All Brands'));
            if (close) openDropdown(false);
        }

        function filterList(q) {
            const query = q.trim().toLowerCase();
            if (searchClear) searchClear.hidden = !query;
            options().forEach((item) => {
                const code = (item.getAttribute('data-code') || '').toLowerCase();
                const name = (item.getAttribute('data-name') || '').toLowerCase();
                const isAll = code === '';
                item.hidden = !(isAll || !query || code.includes(query) || name.includes(query));
            });
        }

        function openDropdown(open) {
            dd.classList.toggle('is-open', open);
            trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (menu) menu.hidden = !open;
            if (open && searchInput) {
                searchInput.value = '';
                filterList('');
                setTimeout(() => searchInput.focus(), 60);
            }
        }

        trigger?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openDropdown(!dd.classList.contains('is-open'));
        });
        menu?.addEventListener('click', (e) => e.stopPropagation());
        searchInput?.addEventListener('input', () => filterList(searchInput.value));
        searchClear?.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            filterList('');
            searchInput?.focus();
        });
        options().forEach((opt) => {
            opt.addEventListener('click', (e) => {
                e.preventDefault();
                const code = String(opt.getAttribute('data-code') || '');
                const name = opt.querySelector('.psc-lk-dd-name')?.textContent || code || 'All Brands';
                selectBrand(code, name);
            });
        });
        document.addEventListener('click', (e) => {
            if (dd.classList.contains('is-open') && !dd.contains(e.target)) {
                openDropdown(false);
            }
        });
        selectBrand('', 'All Brands', { close: false });
        openDropdown(false);
    }

    function selectedBrand() {
        return String($('pscHdrBrand')?.value || $('pscLkBrand')?.value || listBrand || '').trim();
    }

    function bindHeaderBrandDropdown() {
        const dd = $('pscHdrBrandDropdown');
        if (!dd) return;
        const trigger = $('pscHdrBrandTrigger');
        const menu = $('pscHdrBrandMenu');
        const hiddenInput = $('pscHdrBrand');
        const searchInput = $('pscHdrBrandSearch');
        const searchClear = $('pscHdrBrandSearchClear');
        const selectAllBtn = $('pscHdrBrandSelectAll');
        const clearAllBtn = $('pscHdrBrandClearAll');
        const applyBtn = $('pscHdrBrandApply');
        const cancelBtn = $('pscHdrBrandCancel');
        const countInfoEl = $('pscHdrBrandCountInfo');
        const items = () => Array.from(dd.querySelectorAll('.po-multi-item'));
        const checkboxes = () => hdrBrandCheckboxes();
        let initialChecked = [];

        function updateCountInfo() {
            const cbs = checkboxes();
            const n = cbs.filter((c) => c.checked).length;
            if (countInfoEl) countInfoEl.textContent = `${n} of ${cbs.length} selected`;
            items().forEach((item) => {
                const cb = item.querySelector('.po-multi-checkbox');
                item.classList.toggle('is-checked', !!cb?.checked);
            });
        }

        function filterList(q) {
            const query = q.trim().toLowerCase();
            if (searchClear) searchClear.style.display = query ? 'flex' : 'none';
            items().forEach((item) => {
                const code = (item.getAttribute('data-code') || '').toLowerCase();
                const name = (item.getAttribute('data-name') || '').toLowerCase();
                item.style.display = (!query || code.includes(query) || name.includes(query)) ? 'flex' : 'none';
            });
        }

        function openDropdown(open) {
            dd.classList.toggle('is-open', open);
            trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) {
                initialChecked = checkboxes().filter((c) => c.checked).map((c) => c.value);
                if (searchInput) {
                    searchInput.value = '';
                    filterList('');
                    setTimeout(() => searchInput.focus(), 60);
                }
            }
        }

        function restoreInitial() {
            checkboxes().forEach((c) => { c.checked = initialChecked.includes(c.value); });
            updateCountInfo();
        }

        trigger?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openDropdown(!dd.classList.contains('is-open'));
        });
        menu?.addEventListener('click', (e) => e.stopPropagation());
        checkboxes().forEach((cb) => cb.addEventListener('change', updateCountInfo));
        searchInput?.addEventListener('input', () => filterList(searchInput.value));
        searchClear?.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            filterList('');
            searchInput?.focus();
        });
        selectAllBtn?.addEventListener('click', () => {
            items().forEach((item) => {
                if (item.style.display === 'none') return;
                const cb = item.querySelector('.po-multi-checkbox');
                if (cb) cb.checked = true;
            });
            updateCountInfo();
        });
        clearAllBtn?.addEventListener('click', () => {
            items().forEach((item) => {
                if (item.style.display === 'none') return;
                const cb = item.querySelector('.po-multi-checkbox');
                if (cb) cb.checked = false;
            });
            updateCountInfo();
        });
        cancelBtn?.addEventListener('click', () => {
            restoreInitial();
            openDropdown(false);
        });
        applyBtn?.addEventListener('click', () => {
            const selected = checkboxes().filter((c) => c.checked).map((c) => c.value);
            const val = selected.join(',');
            const oldVal = hiddenInput ? hiddenInput.value : '';
            listBrand = val;
            syncHdrBrandUi(selected);
            openDropdown(false);
            if (val !== oldVal && (listLoadedOnce || page.classList.contains('is-psc-list'))) {
                applyHeaderListFilters({ openPo: false });
            }
        });
        document.addEventListener('click', (e) => {
            if (dd.classList.contains('is-open') && !dd.contains(e.target)) {
                restoreInitial();
                openDropdown(false);
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && dd.classList.contains('is-open')) {
                restoreInitial();
                openDropdown(false);
            }
        });

        updateCountInfo();
        updateHdrBrandTriggerUI(parseBrandCodes(hiddenInput?.value || listBrand));
    }

    function poStatusKey(po) {
        return String(po || '').replace(/\D/g, '').replace(/^0+/, '') || String(po || '');
    }

    function samePoKey(a, b) {
        const ka = poStatusKey(a);
        const kb = poStatusKey(b);
        return !!ka && !!kb && ka === kb;
    }

    // Never persist costing status in localStorage — session memory only (listItemCache).
    try {
        localStorage.removeItem('pcwCostListStatus:v2');
        localStorage.removeItem('pcwCostListStatus:v1');
    } catch (_) { /* ignore */ }

    /** Session cache of full validate payloads — validate once per PO, then reuse from memory. */
    function getCachedValidatePayload(po) {
        const poKey = String(po || '');
        if (!poKey) return null;
        const bare = poKey.replace(/^0+/, '') || poKey;
        const digitKey = poStatusKey(poKey);
        const padded = bare.length < 10 ? bare.padStart(10, '0') : '';
        const hit = listItemCache[poKey]
            || listItemCache[bare]
            || (digitKey ? listItemCache[digitKey] : null)
            || (padded ? listItemCache[padded] : null)
            || null;
        if (hit && Array.isArray(hit.records)) return hit;
        return null;
    }

    function clearValidateCache(po) {
        const poKey = String(po || '');
        if (!poKey) return;
        const bare = poKey.replace(/^0+/, '') || poKey;
        const digitKey = poStatusKey(poKey);
        const padded = bare.length < 10 ? bare.padStart(10, '0') : '';
        delete listItemCache[poKey];
        delete listItemCache[bare];
        if (digitKey) delete listItemCache[digitKey];
        if (padded) delete listItemCache[padded];
    }

    /*
     * Fallback when costing validate has not run yet.
     * List API stubs every PO as MAPPING_REQUIRED / not_started — that is NOT a real
     * costing result. Keep those as PENDING until /validate (or detail open) runs.
     */
    function workflowListStatus(rec) {
        const bucket = String(rec?.status_bucket || '').toLowerCase();
        if (bucket === 'completed') return 'PASSED';
        if (bucket === 'in_review' || bucket === 'rejected') return 'NEED_TO_REVIEW';
        if (bucket === 'not_started' || bucket === 'pending') return 'PENDING';
        const raw = String(rec?.validation_status || rec?.workflow_stage || '').toLowerCase().trim();
        if (raw === 'mapping required' || raw === 'mapping_required' || raw === 'pending' || raw === 'not started') {
            return 'PENDING';
        }
        if (raw.includes('validated') || raw.includes('completed') || raw === 'passed' || raw === 'valid') {
            return 'PASSED';
        }
        if (raw.includes('review') || raw.includes('rejected')) return 'NEED_TO_REVIEW';
        return 'PENDING';
    }

    function materialTypeLabel(rec) {
        const cat = String(rec?.mat_category || '').toLowerCase();
        if (cat === 'fabric') return 'Fabric';
        if (cat === 'trims') return 'Trims';
        if (cat === 'mixed') return 'Mixed';
        const cats = Array.isArray(rec?.mat_categories)
            ? rec.mat_categories.map((c) => String(c).toLowerCase())
            : [];
        if (cats.includes('fabric') && cats.includes('trims')) return 'Mixed';
        if (cats.includes('fabric')) return 'Fabric';
        if (cats.includes('trims')) return 'Trims';
        const types = Array.isArray(rec?.material_types)
            ? rec.material_types
            : String(rec?.material_type || '').split(',').map((s) => s.trim()).filter(Boolean);
        const joined = types.join(' ').toUpperCase();
        const hasFab = /FAB|FABRIC|ZFAB/.test(joined);
        const hasTrim = /TRIM|ZTRIM|PACK/.test(joined);
        if (hasFab && hasTrim) return 'Mixed';
        if (hasFab) return 'Fabric';
        if (hasTrim) return 'Trims';
        return '—';
    }

    function listStatusBadge(st) {
        const s = String(st || 'PENDING').toUpperCase().replace(/\s+/g, '_');
        let cls = 'is-pending';
        let icon = 'schedule';
        let label = 'Pending';
        if (s === 'PASSED') {
            cls = 'is-pass';
            icon = 'check_circle';
            label = 'Valid';
        } else if (s === 'NEED_TO_REVIEW' || s === 'NEEDS_REVIEW') {
            cls = 'is-review';
            icon = 'rate_review';
            label = 'Need to Review';
        } else if (s === 'MAPPING_REQUIRED' || s === 'MISSING_REQUIRED' || s === 'UNMATCHED') {
            cls = 'is-mapping';
            icon = 'error';
            label = 'Mapping Required';
        }
        return `<span class="psc-status-badge ${cls}">
            <span class="material-icons-round" aria-hidden="true">${icon}</span>
            <em>${esc(label)}</em>
        </span>`;
    }

    function listMatBadge(label) {
        const raw = String(label || '').trim();
        if (!raw || raw === '—') {
            return `<span class="psc-mat-badge is-empty"><em>—</em></span>`;
        }
        const low = raw.toLowerCase();
        let cls = 'is-empty';
        let icon = 'label';
        if (low.includes('trim')) {
            cls = 'is-trims';
            icon = 'local_offer';
        } else if (low.includes('fab')) {
            cls = 'is-fabric';
            icon = 'layers';
        } else if (low.includes('mix')) {
            cls = 'is-mixed';
            icon = 'category';
        }
        return `<span class="psc-mat-badge ${cls}">
            <span class="material-icons-round" aria-hidden="true">${icon}</span>
            <em>${esc(raw)}</em>
        </span>`;
    }

    /** Same RESULT buckets as detail KPIs / rowStatusDisplay (not a loose maktx heuristic). */
    function costingListStatusFromRecords(records) {
        let passed = 0;
        let mapping = 0;
        let review = 0;
        let detail = 0;
        (records || []).forEach((r) => {
            if (!r || r.is_footer || r._footer) return;
            if (String(r.row_kind || '').toLowerCase() === 'footer') return;
            detail += 1;
            syncRowActualAndStatus(r);
            const st = rowStatusDisplay(r);
            if (st.key === 'mapping') mapping += 1;
            else if (st.key === 'warn') review += 1;
            else passed += 1;
        });
        if (!detail) return { status: 'MAPPING_REQUIRED', passed: 0, mapping: 0, review: 0 };
        if (mapping > 0) return { status: 'MAPPING_REQUIRED', passed, mapping, review };
        if (review > 0) return { status: 'NEED_TO_REVIEW', passed, mapping, review };
        if (passed > 0) return { status: 'PASSED', passed, mapping, review };
        return { status: 'MAPPING_REQUIRED', passed, mapping, review };
    }

    function normalizeListRow(rec) {
        const po = String(rec.purchase_order || '');
        const cached = getCachedValidatePayload(po);
        const items = Number(rec.items_count || 0) || 0;
        let st = workflowListStatus(rec);
        let passed = 0;
        let exceptions = 0;
        let pending = 0;
        const hasCache = !!(cached && Array.isArray(cached.records) && cached.records.length);
        if (hasCache) {
            const rollup = costingListStatusFromRecords(cached.records);
            st = rollup.status;
            passed = rollup.passed;
            exceptions = rollup.review;
            pending = rollup.mapping;
        } else if (st === 'PASSED') {
            passed = items || 1;
        } else if (st === 'NEED_TO_REVIEW') {
            exceptions = items || 1;
        } else {
            // Until validate fills listItemCache, keep counts in Pending (not fake Mapping Required).
            pending = items || 1;
        }
        const totvalue = Number(rec.total_value ?? rec.totvalue ?? rec.net_value ?? 0) || 0;
        return {
            ...rec,
            purchase_order: po,
            _mat_label: materialTypeLabel(rec),
            _validation_status: st,
            _passed: passed,
            _exceptions: exceptions,
            _pending: pending,
            _validated: hasCache,
            items_count: items,
            total_value: totvalue,
            totvalue,
        };
    }

    function pctLabel(n, total) {
        if (!total) return '0%';
        return `${Math.round((n / total) * 100)}%`;
    }

    /** Unique PO keys currently held in the session validate cache (across pages). */
    function listCachedPoKeys() {
        const keys = Object.create(null);
        Object.keys(listItemCache || {}).forEach((k) => {
            const bare = String(k || '').replace(/\D/g, '').replace(/^0+/, '') || String(k || '');
            if (bare) keys[bare] = true;
        });
        return Object.keys(keys);
    }

    function fillListKpis() {
        const total = listServerTotal || listRows.length;
        let passed = 0;
        let review = 0;
        let missing = 0;
        let value = Number(listTotals?.total_value ?? 0) || 0;
        const source = listRows.length ? listRows : listFiltered;
        const cachedKeys = listCachedPoKeys();
        const anyCosting = cachedKeys.length > 0
            || source.some((r) => !!r._validated);

        if (anyCosting || listRuntimeRunning) {
            // Grand Valid/Review/Mapping from full session cache (not current page only)
            const seen = Object.create(null);
            cachedKeys.forEach((bare) => {
                if (seen[bare]) return;
                seen[bare] = true;
                const payload = getCachedValidatePayload(bare);
                if (!payload || !Array.isArray(payload.records)) return;
                const rollup = costingListStatusFromRecords(payload.records);
                const st = String(rollup.status || '');
                if (st === 'PASSED') passed += 1;
                else if (st === 'NEED_TO_REVIEW' || st === 'NEEDS_REVIEW') review += 1;
                else missing += 1;
            });
            // Also count current-page rows not yet in cache (workflow / pending)
            source.forEach((r) => {
                const bare = String(r.purchase_order || '').replace(/\D/g, '').replace(/^0+/, '')
                    || String(r.purchase_order || '');
                if (!bare || seen[bare]) return;
                seen[bare] = true;
                const st = String(r._validation_status || '');
                if (st === 'PASSED') passed += 1;
                else if (st === 'NEED_TO_REVIEW' || st === 'NEEDS_REVIEW') review += 1;
                else if (st === 'MAPPING_REQUIRED' || st === 'MISSING_REQUIRED') missing += 1;
            });
            const known = passed + review + missing;
            if (total > known) {
                // Unvalidated / unloaded POs stay in Mapping Required bucket for KPI completeness
                missing += (total - known);
            }
        } else {
            const hasWorkflowTotals = listTotals
                && (listTotals.validation_enriched
                    || listTotals.status_completed != null
                    || listTotals.status_in_review != null
                    || listTotals.status_not_started != null);

            if (hasWorkflowTotals) {
                // Server totals are grand (all pages), not current page
                passed = Number(listTotals.status_completed || listTotals.status_validated || 0) || 0;
                review = (Number(listTotals.status_in_review || 0) || 0)
                    + (Number(listTotals.status_rejected || 0) || 0);
                missing = Number(listTotals.status_mapping || listTotals.status_unmatched || 0) || 0;
                const accounted = passed + review + missing;
                if (accounted === 0 && total > 0) {
                    missing = total;
                } else if (accounted < total) {
                    missing += (total - accounted);
                }
            } else {
                source.forEach((r) => {
                    const st = String(r._validation_status || '');
                    if (st === 'PASSED') passed += 1;
                    else if (st === 'NEED_TO_REVIEW' || st === 'NEEDS_REVIEW') review += 1;
                    else if (st === 'MAPPING_REQUIRED' || st === 'MISSING_REQUIRED') missing += 1;
                });
                if (total > source.length) {
                    missing += Math.max(0, total - source.length);
                }
            }
        }
        if (!listTotals) {
            value = 0;
            listFiltered.forEach((r) => { value += Number(r.total_value || 0) || 0; });
        }

        if ($('pscKpiTotal')) $('pscKpiTotal').textContent = qty(total);
        if ($('pscKpiPassed')) $('pscKpiPassed').textContent = qty(passed);
        if ($('pscKpiReview')) $('pscKpiReview').textContent = qty(review);
        if ($('pscKpiPending')) $('pscKpiPending').textContent = qty(missing);
        if ($('pscKpiPassedPct')) $('pscKpiPassedPct').textContent = `Valid (${pctLabel(passed, total)})`;
        if ($('pscKpiReviewPct')) $('pscKpiReviewPct').textContent = `Need to Review (${pctLabel(review, total)})`;
        if ($('pscKpiPendingPct')) $('pscKpiPendingPct').textContent = `Mapping Required (${pctLabel(missing, total)})`;
        if ($('pscKpiValue')) $('pscKpiValue').textContent = money(value);
        syncListStatusFilterUi();
    }

    function listRowMatchesStatusFilter(r, filter) {
        const f = String(filter || '').toUpperCase().replace(/\s+/g, '_');
        if (!f) return true;
        const st = String(r?._validation_status || '').toUpperCase().replace(/\s+/g, '_');
        if (f === 'PASSED') return st === 'PASSED';
        if (f === 'NEED_TO_REVIEW' || f === 'NEEDS_REVIEW') {
            return st === 'NEED_TO_REVIEW' || st === 'NEEDS_REVIEW';
        }
        if (f === 'MAPPING_REQUIRED') {
            return st === 'MAPPING_REQUIRED' || st === 'MISSING_REQUIRED'
                || st === 'PENDING' || st === 'UNMATCHED';
        }
        return st === f;
    }

    function syncListStatusFilterUi() {
        const cur = String(listStatusFilter || '');
        document.querySelectorAll('#pscStatusFilter .psc-status-seg-btn').forEach((btn) => {
            const key = String(btn.getAttribute('data-status-filter') || '');
            const on = key === cur;
            btn.classList.toggle('is-on', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.querySelectorAll('#pscListKpis .pcb-kpi.is-filter').forEach((card) => {
            const key = String(card.getAttribute('data-status-filter') || '');
            // Only highlight when a real status filter is on (not All / Total POs)
            card.classList.toggle('is-active-filter', !!cur && key === cur);
        });
    }

    function setListStatusFilter(next) {
        listStatusFilter = String(next || '').toUpperCase().replace(/\s+/g, '_');
        if (listStatusFilter === 'NEEDS_REVIEW') listStatusFilter = 'NEED_TO_REVIEW';
        if (!['', 'PASSED', 'NEED_TO_REVIEW', 'MAPPING_REQUIRED'].includes(listStatusFilter)) {
            listStatusFilter = '';
        }
        syncListStatusFilterUi();
        applyListFilter();
    }

    function applyListFilter() {
        const q = listQuickQ.trim().toLowerCase();
        let rows = listRows.slice();
        if (listStatusFilter) {
            rows = rows.filter((r) => listRowMatchesStatusFilter(r, listStatusFilter));
        }
        if (q) {
            rows = rows.filter((r) => {
                const hay = [
                    r.purchase_order, r.supplier, r.supplier_full_name, r.brand_name, r._mat_label,
                    r._validation_status,
                ].map((x) => String(x || '').toLowerCase()).join(' ');
                return hay.includes(q);
            });
        }
        const dir = listSortDir === 'asc' ? 1 : -1;
        rows.sort((a, b) => {
            const key = listSortKey;
            let av;
            let bv;
            if (key === 'po') {
                av = String(a.purchase_order || '');
                bv = String(b.purchase_order || '');
            } else if (key === 'date') {
                // Prefer ISO po_date so oldest→newest sorts correctly
                av = String(a.po_date || a.date || '');
                bv = String(b.po_date || b.date || '');
            } else if (key === 'status') {
                av = String(a._validation_status || '');
                bv = String(b._validation_status || '');
            } else if (key === 'material') {
                av = String(a._mat_label || '');
                bv = String(b._mat_label || '');
            } else if (key === 'brand_name') {
                av = String(a.brand_name || '');
                bv = String(b.brand_name || '');
            } else if (key === 'vendor_name') {
                av = String(a.supplier_full_name || '');
                bv = String(b.supplier_full_name || '');
            } else if (key === 'vendor_code') {
                av = String(a.supplier || '');
                bv = String(b.supplier || '');
            } else if (key === 'items') {
                av = Number(a.items_count || 0);
                bv = Number(b.items_count || 0);
            } else if (key === 'passed') {
                av = Number(a._passed || 0);
                bv = Number(b._passed || 0);
            } else if (key === 'exceptions') {
                av = Number(a._exceptions || 0);
                bv = Number(b._exceptions || 0);
            } else if (key === 'pending') {
                av = Number(a._pending || 0);
                bv = Number(b._pending || 0);
            } else if (key === 'totvalue') {
                av = Number(a.totvalue || a.total_value || 0);
                bv = Number(b.totvalue || b.total_value || 0);
            } else {
                av = 0;
                bv = 0;
            }
            if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
            return String(av).localeCompare(String(bv), undefined, { numeric: true }) * dir;
        });
        listFiltered = rows;
        renderListTable();
    }

    function renderListTable() {
        const tbody = $('pscListBody');
        if (!tbody) return;
        const rows = listFiltered;
        const startIdx = (listPage - 1) * listPageSize;
        let footItems = 0;
        let footPassed = 0;
        let footUnmatched = 0;
        let footPending = 0;
        let footValue = 0;
        if (!rows.length) {
            tbody.innerHTML = '<tr class="pcb-empty"><td colspan="19">No purchase orders match the filters.</td></tr>';
        } else {
            tbody.innerHTML = rows.map((r, i) => {
                const sno = startIdx + i + 1;
                const amt = Number(r.totvalue ?? r.total_value ?? 0) || 0;
                const items = Number(r.items_count || 0) || 0;
                const passed = Number(r._passed || 0) || 0;
                const unmatched = Number(r._exceptions || 0) || 0;
                const pending = Number(r._pending || 0) || 0;
                footItems += items;
                footPassed += passed;
                footUnmatched += unmatched;
                footPending += pending;
                footValue += amt;
                return `<tr class="pcb-row">
                    <td class="num">${sno}</td>
                    <td>${listStatusBadge(r._validation_status)}</td>
                    <td><a class="pcb-po-link" href="${esc(detailUrl(r.purchase_order))}"
                           target="_blank" rel="noopener noreferrer"
                           data-po="${esc(r.purchase_order)}"
                           title="Open PO details in new tab">${esc(r.purchase_order)}</a></td>
                    <td>${fmtDate(r.po_date || r.date)}</td>
                    <td>${listMatBadge(r._mat_label)}</td>
                    <td>${dash(r.brand_name)}</td>
                    <td class="num">${qty(items)}</td>
                    <td class="psc-vendor-name" title="${esc(r.supplier_full_name || '')}">${dash(r.supplier_full_name)}</td>
                    <td>${dash(r.supplier)}</td>
                    <td class="num">${qty(passed)}</td>
                    <td class="num">${qty(unmatched)}</td>
                    <td class="num">${qty(pending)}</td>
                    <td class="num"><span class="pcb-inr-val">${money(amt)}</span></td>
                    ${listActionCells(r)}
                </tr>`;
            }).join('');
        }

        const foot = $('pscListFoot');
        if (foot) {
            foot.hidden = !rows.length;
            if ($('pscFootItems')) $('pscFootItems').textContent = rows.length ? qty(footItems) : '—';
            if ($('pscFootPassed')) $('pscFootPassed').textContent = rows.length ? qty(footPassed) : '—';
            if ($('pscFootUnmatched')) $('pscFootUnmatched').textContent = rows.length ? qty(footUnmatched) : '—';
            if ($('pscFootPending')) $('pscFootPending').textContent = rows.length ? qty(footPending) : '—';
            if ($('pscFootValue')) {
                $('pscFootValue').textContent = rows.length ? money(footValue) : '—';
            }
        }

        const pages = Math.max(1, listPageCount || 1);
        if ($('pscListPager')) {
            // Always show pager once list is loaded so page size / navigation is obvious
            $('pscListPager').hidden = !listLoadedOnce;
            if ($('pscListPageInfo')) {
                $('pscListPageInfo').textContent = `Page ${listPage} of ${pages} · ${listPageSize} per page`;
            }
            if ($('pscListPrev')) $('pscListPrev').disabled = listPage <= 1 || listFetching || listRuntimeRunning;
            if ($('pscListNext')) $('pscListNext').disabled = listPage >= pages || listFetching || listRuntimeRunning;
        }
        if ($('pscListCount')) {
            $('pscListCount').textContent = listServerTotal
                ? `${rows.length} of ${listServerTotal}`
                : `${rows.length}`;
        }
        fillListKpis();
    }

    function setListRuntimeStatus(on, text = '') {
        const wrap = $('pscListRuntime');
        const label = $('pscListRuntimeText');
        if (wrap) wrap.hidden = !on;
        if (label && text) label.textContent = text;
    }

    function stopListValidation() {
        listRuntimeToken += 1;
        listRuntimeRunning = false;
        listValidateQueue = [];
        listValidatingPos.clear();
        setListRuntimeStatus(false);
        if (!listFetching) setLoading(false);
    }

    function syncListRow(po) {
        const poKey = String(po || '');
        if (!poKey) return;
        const idx = listRows.findIndex((r) => samePoKey(r.purchase_order, poKey));
        if (idx >= 0) listRows[idx] = normalizeListRow(listRows[idx]);
        const fIdx = listFiltered.findIndex((r) => samePoKey(r.purchase_order, poKey));
        if (fIdx >= 0) {
            const src = listRows.find((r) => samePoKey(r.purchase_order, poKey));
            if (src) listFiltered[fIdx] = src;
        }
    }

    /** Align list cache with detail: remap QR, clear stale mapping flags, sync PASS/REVIEW. */
    function prepareValidateRecords(data) {
        const payload = data && typeof data === 'object' ? data : {};
        const records = Array.isArray(payload.records) ? payload.records : [];
        applySavedManualMappings(
            Array.isArray(payload.manual_mappings) ? payload.manual_mappings : [],
            records
        );
        fixQrLabelBudgetFields(records);
        records.forEach((r) => {
            if (!r || String(r.row_kind || '').toLowerCase() === 'footer') return;
            if (needsMapping(r) || poDescMissesCostMatrix(r)) {
                r.needs_manual_match = true;
                r._zcost_pending = true;
                if (poDescMissesCostMatrix(r)) {
                    // Clear weak / wrong matrix link (e.g. HANGTAGS for JOKER TAG)
                    r.cost_item = '';
                    r.zcost_item = '';
                    r.costing_item_no = '';
                    r.matched_line_key = '';
                    r.maktx = '';
                    r.cost_description = '';
                    r.budget_cost_per_gmt = null;
                    r.budget_cost_per_piece = null;
                    r.expected_unit_cost = null;
                    r.total_inr = null;
                    r.budget_inr = null;
                    r.cost_total_inr = null;
                    r.status = 'NOT_MATCHED';
                    r.validation_result = 'Mapping Required — PO material desc has no hit in zCOST matrix';
                } else if (!r.status || /pass|valid|needs_review|ambiguous/i.test(String(r.status))) {
                    r.status = 'NOT_MATCHED';
                }
                if (!r.validation_result || /^pass\b|need to review/i.test(String(r.validation_result || ''))) {
                    r.validation_result = 'Mapping Required — no linked zCOST line / quotation';
                }
            } else if (hasCostingLink(r)) {
                r.needs_manual_match = false;
                r.family_mismatch = false;
                r._zcost_pending = false;
            } else {
                r.needs_manual_match = true;
                r._zcost_pending = true;
                if (!r.status || /pass|valid|needs_review|ambiguous/i.test(String(r.status))) {
                    r.status = 'NOT_MATCHED';
                }
                if (!r.validation_result || /^pass\b|need to review/i.test(String(r.validation_result || ''))) {
                    r.validation_result = 'Mapping Required — no linked zCOST line / quotation';
                }
            }
            syncRowActualAndStatus(r);
        });
        payload.records = records;
        return payload;
    }

    function cacheListValidateResult(po, data) {
        const poKey = String(po || '');
        if (!poKey || !data) return null;
        const bare = poKey.replace(/^0+/, '') || poKey;
        const digitKey = poStatusKey(poKey);
        const prepared = prepareValidateRecords(data);
        listItemCache[poKey] = prepared;
        if (bare !== poKey) listItemCache[bare] = prepared;
        if (digitKey && digitKey !== poKey && digitKey !== bare) listItemCache[digitKey] = prepared;
        syncListRow(poKey);
        if (bare !== poKey) syncListRow(bare);
        // Refresh bulk table badges when detail/list validate finishes
        if (listLoadedOnce && typeof applyListFilter === 'function') {
            applyListFilter();
        }
        return prepared;
    }

    function chunkPos(arr, size) {
        const out = [];
        const n = Math.max(1, size | 0);
        for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
        return out;
    }

    function yieldToUi() {
        return new Promise((resolve) => {
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => setTimeout(resolve, 0));
            } else {
                setTimeout(resolve, 0);
            }
        });
    }

    /** Chunked bulk validate — keep list interactive; paint badges after each wave. */
    async function validateListBulk(pos = []) {
        const need = [...new Set(
            pos.map(String).filter((po) => po && !getCachedValidatePayload(po))
        )];
        if (!need.length) {
            setListRuntimeStatus(false);
            listValidatingPos.clear();
            setLoading(false);
            return { ok: 0, fail: 0 };
        }

        const token = ++listRuntimeToken;
        listRuntimeRunning = true;
        listValidateQueue = need.slice();
        listValidatingPos.clear();
        // Do not block the list behind a full-page loader — show rows first, validate in background
        setLoading(false);
        setListRuntimeStatus(true, `Validating ${need.length} PO(s)…`);

        let ok = 0;
        let fail = 0;
        const batches = chunkPos(need, 8);
        try {
            for (let i = 0; i < batches.length; i += 1) {
                if (token !== listRuntimeToken) return { ok: 0, fail: 0 };
                const batch = batches[i];
                try {
                    const res = await fetch(cfg.validateBulkUrl, {
                        method: 'POST',
                        headers: {
                            Accept: 'application/json',
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest',
                        },
                        credentials: 'same-origin',
                        cache: 'no-store',
                        body: JSON.stringify({
                            pos: batch,
                            mat_cat: selectedMat(),
                            mode: 'validated',
                        }),
                    });
                    const json = await res.json().catch(() => null);
                    if (token !== listRuntimeToken) return { ok: 0, fail: 0 };
                    if (!res.ok || !json || json.success === false) {
                        throw new Error(json?.message || json?.error || 'Bulk validation failed');
                    }
                    const results = json.data?.results && typeof json.data.results === 'object'
                        ? json.data.results
                        : {};
                    batch.forEach((po) => {
                        const row = results[po] || results[po.replace(/^0+/, '')] || null;
                        if (row && row.data) {
                            cacheListValidateResult(po, row.data);
                            if (row.success !== false) ok += 1;
                            else fail += 1;
                        } else {
                            fail += 1;
                        }
                    });
                } catch (_) {
                    fail += batch.length;
                }
                const doneN = Math.min(need.length, (i + 1) * 8);
                setListRuntimeStatus(true, `Validated ${doneN} / ${need.length}…`);
                applyListFilter();
                await yieldToUi();
            }
        } catch (err) {
            fail = need.length;
            toast(err.message || 'Bulk validation failed');
        } finally {
            if (token === listRuntimeToken) {
                listRuntimeRunning = false;
                listValidateQueue = [];
                listValidatingPos.clear();
                setListRuntimeStatus(false);
                setLoading(false);
                applyListFilter();
                if (ok > 0 || fail > 0) {
                    toast(
                        fail
                            ? `Validated ${ok} PO(s) · ${fail} failed`
                            : `Validated ${ok} PO(s)`
                    );
                }
            }
        }
        return { ok, fail };
    }

    function enqueueListValidation(pos = []) {
        void validateListBulk(pos);
    }

    async function fetchList(opts = {}) {
        if (listFetching) return;
        stopListValidation();
        const mat = selectedMat();
        const brand = opts.brand != null
            ? String(opts.brand || '').trim()
            : selectedBrand();
        const pageToLoad = Math.max(1, Number(opts.page != null ? opts.page : 1) || 1);
        const po = digits(opts.po != null ? opts.po : listPoFilter).slice(0, 10);
        listBrand = brand;
        if ($('pscHdrBrand')) $('pscHdrBrand').value = brand;
        if ($('pscLkBrand')) $('pscLkBrand').value = brand;
        listPoFilter = po;

        const params = new URLSearchParams({
            list: '1',
            mat_cat: mat,
            page: String(pageToLoad),
            page_size: String(listPageSize),
            _: String(Date.now()),
        });
        if (brand) params.set('brand', brand);
        if (po) params.set('po', po);

        listFetching = true;
        showList();
        setLoading(true, po ? `Loading PO ${po}…` : 'Loading purchase orders…', {
            mode: 'list',
            hint: po
                ? `Searching released purchase order ${po}`
                : 'Loading the Released PO list from SAP',
        });
        if ($('pscListBody')) {
            $('pscListBody').innerHTML = '<tr class="pcb-empty"><td colspan="19">Loading purchase orders…</td></tr>';
        }
        try {
            const res = await fetch(`${cfg.listUrl}?${params}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store',
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json || json.success === false) {
                throw new Error(json?.message || json?.error || 'Unable to load purchase orders');
            }
            const data = json.data || {};
            const records = Array.isArray(data.records) ? data.records : [];
            listPage = Number(data.page || pageToLoad) || 1;
            listServerTotal = Number(data.total || records.length) || 0;
            listPageCount = Number(data.page_count || Math.max(1, Math.ceil(listServerTotal / listPageSize))) || 1;
            listTotals = data.totals && typeof data.totals === 'object' ? data.totals : null;
            // Only wipe session validate cache on explicit filter/approval refresh — never on paging.
            if (opts.resetCache === true) listItemCache = Object.create(null);
            // List payload → listRows (memory). Then validate only missing POs into listItemCache.
            listRows = records.map((r) => normalizeListRow(r));
            listLoadedOnce = true;
            listQuickQ = String($('pscListSearch')?.value || '');
            applyListFilter();
            setUrlPo('', { list: true });
            listFetching = false;
            // Show list immediately; enrich status badges in background
            setLoading(false);
            const needValidate = listRows
                .map((r) => String(r.purchase_order || ''))
                .filter((po) => po && !getCachedValidatePayload(po));
            if (needValidate.length) {
                void validateListBulk(needValidate);
            } else {
                setListRuntimeStatus(false);
            }
        } catch (err) {
            listRows = [];
            listFiltered = [];
            listServerTotal = 0;
            listPageCount = 1;
            listTotals = null;
            renderListTable();
            toast(err.message || 'Unable to load purchase orders');
            setLoading(false);
        } finally {
            listFetching = false;
        }
    }

    function exportListCsv() {
        const rows = listFiltered;
        if (!rows.length) {
            toast('No rows to export');
            return;
        }
        const headers = [
            'S.No', 'Status', 'PO Number', 'PO Date', 'Material', 'Brand Name',
            'No. of Items', 'Vendor Name', 'Vendor Code', 'Passed', 'Unmatched', 'Pending', 'Total PO INR Value',
            'Remarks', 'Sent / Receive', 'E-Sign',
        ];
        const lines = [headers.join(',')];
        const startIdx = (listPage - 1) * listPageSize;
        rows.forEach((r, i) => {
            const remarks = Array.isArray(r.remarks_all) && r.remarks_all.length
                ? r.remarks_all.join(' | ')
                : (r.remarks || r.status_remarks || '');
            const cells = [
                startIdx + i + 1,
                r._validation_status,
                r.purchase_order,
                r.po_date || r.date,
                r._mat_label,
                r.brand_name,
                r.items_count,
                r.supplier_full_name,
                r.supplier,
                r._passed,
                r._exceptions,
                r._pending,
                r.totvalue ?? r.total_value,
                remarks,
                r.sent_receive_status || '',
                r.esign_status || '',
            ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`);
            lines.push(cells.join(','));
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `po-wise-costing-${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    // null/'' must stay null — Number(null)===0 would wipe PURP / blank fields
    function nVal(v) {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(String(v).replace(/,/g, ''));
        return Number.isFinite(n) ? n : null;
    }

    /** Numeric value greater than 0 (treats 0 / blank as missing). */
    function positiveNum(v) {
        const n = nVal(v);
        return n !== null && n > 0 ? n : null;
    }

    /** Real UoM only — rejects currencies and numeric WID_SIZ values like 2.8. */
    function sanitizeUom(v) {
        const u = String(v || '').trim().toUpperCase();
        if (!u) return '';
        if (['INR', 'USD', 'EUR', 'GBP', 'AUD', 'EURO', 'IND'].includes(u)) return '';
        if (Number.isFinite(Number(String(u).replace(/,/g, '')))) return '';
        return u;
    }

    function normalizeCurr(v) {
        let c = String(v || '').trim().toUpperCase();
        if (c === 'EURO') c = 'EUR';
        if (c === 'IND' || c === '') c = 'INR';
        return c;
    }

    function padPosnr(itemNo) {
        const digitsOnly = String(itemNo ?? '').replace(/\D/g, '');
        if (!digitsOnly) return '000010';
        return digitsOnly.padStart(6, '0').slice(-6);
    }

    /** Open Sales Costing Sheet (zCOST) for QuotationNo / VBELN. */
    function zcostViewUrl(quote, itemNo) {
        const raw = String(quote ?? '').trim();
        const q = (raw.match(/\d+/) || [raw])[0];
        if (!q) return '';
        const item = String(itemNo ?? '').trim();
        const posnr = /^\d+$/.test(item.replace(/^0+/, '') || item) ? padPosnr(item) : '000010';
        const base = String(cfg.zcostUrl || 'zcost').trim() || 'zcost';
        try {
            const u = new URL(base, window.location.origin);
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
        if (!q) return '—';
        const href = zcostViewUrl(q, itemNo);
        if (!href) return esc(q);
        return `<a class="pcw-quote-link" href="${esc(href)}" data-quote="${esc(q)}" target="_blank" rel="noopener noreferrer" title="Open Sales Costing Sheet">${esc(q)}</a>`;
    }

    /** Source zCOST FX rate (USD→INR may be 87 / 90). */
    function sourceConvr(r) {
        return positiveNum(r?.convr) ?? positiveNum(r?.budget_conv_rt) ?? null;
    }

    /** Budget Currency = zCOST CURUNIT (USD / INR / …). */
    function budgetCurrencyDisplay(r) {
        return normalizeCurr(r?.curunit || r?.budget_currency || r?.quoted_currency || 'INR');
    }

    /** Budget Per.Price = raw PURP only (never RATE / never × CONVR). */
    function budgetPerPriceDisplay(r) {
        const purp = positiveNum(r?.purp) ?? positiveNum(r?.budget_per_price);
        return purp == null ? null : Number(purp.toFixed(4));
    }

    /** PO is a QR LABEL trim (30QRL… / "QR LABEL"). */
    function rowIsQrLabel(r) {
        if (!r) return false;
        const blob = [
            r.mat_desc, r.material_desc, r.description, r.material, r.matgroup, r.material_group,
        ].map((v) => String(v || '')).join(' ').toUpperCase();
        return /\bQR\s*LABEL\b|\bQRL\b|30QRL/.test(blob);
    }

    /** True when zCOST MAKTX is a QR LABEL line. */
    function lineIsQrLabel(line) {
        if (!line) return false;
        const blob = `${line.maktx || ''} ${line.description || ''} ${line.item || ''}`.toUpperCase();
        return /\bQR\s*LABEL\b|\bQRL\b/.test(blob);
    }

    /**
     * Resolve the QR LABEL cost line for this PO/SO row (same quotation when possible).
     * Prevents FLAT PACKED / packing TOTALINR 15 from sticking on QR LABEL POs.
     */
    function findQrCostLineForRow(r) {
        const pool = Array.isArray(costLines) ? costLines : [];
        if (!pool.length || !rowIsQrLabel(r)) return null;
        const wantQuote = String(
            r?.quotation || r?.costing_quotation_no || r?.customer_quotation || r?.matched_quotation || ''
        ).replace(/\D/g, '');
        const qrLines = pool.filter(lineIsQrLabel);
        if (!qrLines.length) return null;
        if (wantQuote) {
            const exact = qrLines.find((l) => {
                const lq = String(
                    l.quotation_no || l.costing_quotation_no || l.parent_quotation_no || ''
                ).replace(/\D/g, '');
                return lq === wantQuote;
            });
            if (exact) return exact;
        }
        return qrLines[0] || null;
    }

    /**
     * Force QR LABEL rows onto their QR zCOST line TOTALINR (e.g. 1.6905),
     * overriding a wrong Packing match (FLAT PACKED = 15).
     */
    function fixQrLabelBudgetFields(records) {
        if (!Array.isArray(records) || !records.length) return records;
        records.forEach((r) => {
            if (!r || String(r.row_kind || '').toLowerCase() === 'footer') return;
            if (!rowIsQrLabel(r)) return;
            const line = findQrCostLineForRow(r);
            if (!line) return;
            const tot = nVal(line.total_inr);
            if (tot == null || tot <= 0) return;
            const curTot = nVal(r.total_inr) ?? nVal(r.budget_inr);
            // Remap when missing, or when stuck on a non-QR packing value (e.g. 15)
            if (curTot != null && Math.abs(curTot - tot) < 0.00005 && lineIsQrLabel({
                maktx: r.maktx, description: r.cost_description, item: r.zcost_item,
            })) {
                return;
            }
            applyCostLineToRow(r, line);
            r.total_inr = tot;
            r.budget_inr = tot;
            r.cost_total_inr = tot;
            r.budget_cost_per_piece = tot;
        });
        return records;
    }

    /** Budget Cost Per Garment = matched TOTALINR only (QR rows resolve from cost lines). */
    function budgetCostPerGarmentDisplay(r) {
        if (rowIsQrLabel(r)) {
            const line = findQrCostLineForRow(r);
            const fromLine = positiveNum(line?.total_inr);
            if (fromLine != null) return fromLine;
        }
        return positiveNum(r?.total_inr) ?? positiveNum(r?.budget_inr) ?? positiveNum(r?.cost_total_inr);
    }

    /**
     * Match key shown in Costing Details:
     * PO MaterialDesc "…QR LABEL/…" → zCOST MAKTX "QR LABEL:SIZE WASH CARE" → "QR LABEL"
     */
    function costingMapKey(poDesc, costMaktx, r) {
        const po = String(poDesc || '').toUpperCase();
        const cost = String(costMaktx || '').toUpperCase();
        const mat = String(r?.material || '').toUpperCase();
        const blob = `${po} ${mat}`;
        // Fake matrix = PO desc copied into Costing Matrix — no real map key
        const poNorm = po.replace(/[^A-Z0-9]+/g, ' ').trim();
        const costNorm = cost.replace(/[^A-Z0-9]+/g, ' ').trim();
        if (!costNorm || (poNorm && costNorm === poNorm)) return '';
        if (/\bQR\s*LABEL\b|\bQRL\b|30QRL/.test(blob) && /\bQR\s*LABEL\b|\bQRL\b/.test(cost)) {
            return 'QR LABEL';
        }
        if (/\bHANG\s*TAG\b|\bHANGTAG\b|\bLHT\b/.test(blob) && /\bHANG\s*TAG\b|\bHANGTAG\b/.test(cost)) {
            return 'HANGTAG';
        }
        if (/\bCARE\b|\bLCC\b|WASH\s*CARE/.test(blob) && /\bCARE\b|WASH\s*CARE/.test(cost)) {
            return 'CARE LABEL';
        }
        if (/\bSIZE\b|\bSIZ\b|30SIZ/.test(blob) && /\bSIZE\b/.test(cost)) {
            return 'SIZE LABEL';
        }
        if (/\bBRAND\b/.test(blob) && /\bBRAND\b/.test(cost)) {
            return 'BRAND LABEL';
        }
        if (/\bMAIN\b|\bLML\b/.test(blob) && /\bMAIN\b/.test(cost)) {
            return 'MAIN LABEL';
        }
        // Button: prefer BUTTON + ligne (28L), never weak tokens like SHELL / SIDE / LOGO
        if ((/\bBTN\b|\bBUTTON\b/.test(blob) || isButtonFamily(r)) && /\bBTN\b|\bBUTTON\b/.test(cost)) {
            const sz = blob.match(/\b(\d{1,3})\s*L\b/);
            if (sz && (cost.includes(`${sz[1]}L`) || new RegExp(`\\b${sz[1]}\\b`).test(cost))) {
                return `BUTTON ${sz[1]}L`;
            }
            return 'BUTTON';
        }
        // Shared token between PO desc and costing MAKTX (e.g. style / model codes)
        const weakTok = new Set([
            'THE', 'AND', 'FOR', 'WITH', 'WHITE', 'BLACK', 'LABEL', 'LABELS',
            'SHELL', 'SIDE', 'LOGO', 'POLY', 'PLASTIC', 'NVY', 'NAVY', 'WHT',
            'RED', 'BLU', 'GRN', 'YEL', 'GRY', 'GRS', 'ASSORTED', 'COLOUR', 'COLOR',
        ]);
        const poToks = po.split(/[^A-Z0-9]+/).filter((t) => t.length >= 3);
        const costToks = new Set(cost.split(/[^A-Z0-9]+/).filter((t) => t.length >= 3));
        const hit = poToks.find((t) => costToks.has(t) && !weakTok.has(t));
        if (hit) return hit;
        if (cost) {
            const head = cost.split(/[:/|,]/)[0].trim();
            return head || 'MAKTX';
        }
        return '';
    }

    /** COSTING RATE = PURP × CONVR (Excel). */
    function costingRateDisplay(r) {
        const purp = budgetPerPriceDisplay(r);
        if (purp == null) return null;
        const fx = sourceConvr(r) ?? 1;
        return Number((purp * fx).toFixed(4));
    }

    /** Budget Conv RT = zCOST CONVR (e.g. 87 for USD). */
    function budgetConvRtDisplay(r) {
        return sourceConvr(r) ?? 1;
    }

    /** @deprecated use costingRateDisplay — kept for older call sites */
    function budgetPerPriceInr(r) {
        return costingRateDisplay(r);
    }

    /**
     * CONV (unit factor): real TEMPFIN value when present; else 1 like Excel
     * (ZCOST CDS does not carry CONV — only CONVR FX).
     */
    function unitConvDisplay(r) {
        const raw = nVal(r?.conv);
        if (!r?.conv_defaulted && raw !== null && raw > 0) return raw;
        return 1;
    }

    function fmtStep(v, dig = 2) {
        if (v === null || v === undefined || v === '') return '—';
        const n = Number(v);
        if (!Number.isFinite(n)) return String(v);
        return n.toLocaleString('en-IN', { minimumFractionDigits: dig, maximumFractionDigits: dig });
    }

    /**
     * Real zCOST link only (same bar as workbench Mapping Required).
     * Do NOT treat bare maktx / PO description as mapped — that wrongly flips
     * Mapping Required → Need to Review when Costing Data is still empty.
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
        // Quotation without budget / zCOST item = still unmapped (workbench empty costing cols)
        return !!(quote && hasBudget);
    }

    /** Distinctive PO tokens that should appear on a real zCOST matrix hit. */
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

    /** True when Costing Matrix is just the PO MaterialDesc copied (no real zCOST MAKTX). */
    function costingMatrixIsPoDescCopy(r) {
        if (!r) return false;
        const po = String(r.mat_desc || r.material_desc || r.description || '')
            .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
        const cost = String(r.maktx || r.cost_description || '')
            .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
        if (!po || !cost) return false;
        return po === cost;
    }

    /** True when PO mat desc has no hit against mapped zCOST maktx (e.g. JOKER vs HANGTAGS). */
    function poDescMissesCostMatrix(r) {
        if (!r || r.manual_match) return false;
        // Backend used to fall back maktx → PO desc; treat that as unmapped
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
        // PO mat desc has no zCOST matrix hit → Mapping Required
        if (poDescMissesCostMatrix(r)) return true;
        // Zero budget with only a weak quotation link → still Mapping Required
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
        // Real zCOST link → not Mapping Required
        if (hasCostingLink(r) && !poDescMissesCostMatrix(r)) return false;
        // No link → Mapping Required (even if API left a stale PASS / Need to Review flag)
        return true;
    }

    function itemNeedsMap(item) {
        if (!item) return false;
        return (item.rows || []).some((r) => needsMapping(r));
    }

    /** Workbench-aligned budget ceiling for RESULT compare (prefer TOTALINR piece). */
    function budgetForCompare(r) {
        if (!r) return null;
        const piece = nVal(r.budget_cost_per_piece) ?? nVal(r.budget_cost_per_garment);
        if (piece !== null && piece > 0) return piece;
        const tot = nVal(r.total_inr) ?? nVal(r.cost_total_inr) ?? nVal(r.budget_inr);
        if (tot !== null && tot > 0) return tot;
        const gmt = nVal(r.budget_cost_per_gmt) ?? nVal(r.expected_unit_cost);
        return (gmt !== null && gmt > 0) ? gmt : null;
    }

    function isButtonFamily(r) {
        const mg = String(r?.matgroup || r?.material_group || '').toUpperCase();
        const matDesc = String(r?.mat_desc || r?.material_desc || r?.description || r?.maktx || '').toUpperCase();
        return mg.includes('BUTTON') || mg.includes('SEMI DULL') || mg.includes('HOOK')
            || mg.includes('PEARL BTN') || mg.includes('BADGE') || mg.includes('WASHER')
            || matDesc.includes('BTN') || matDesc.includes('BUTTON') || matDesc.includes('PLASTIC')
            || matDesc.includes('WASHER') || matDesc.includes('SNAP') || matDesc.includes('SHANK')
            || matDesc.includes('BADGE');
    }

    /** PO consumption for ACTUAL_COST = PORATE × CONSUMPTION (never zCOST GROSS dump). */
    function rowConsumption(r) {
        if (!r) return 1;
        let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
        if (fgBom === null || fgBom <= 0) {
            fgBom = isPieceTrimRow(r)
                ? 0
                : (nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0);
        }
        const req = nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
        const cons = resolveBomConsumption(r, req, fgBom || 0);
        return cons > 0 ? cons : 1;
    }

    /** Recompute ACTUAL_COST + PASS/NEEDS_REVIEW like workbench after validate/map. */
    function syncRowActualAndStatus(r) {
        if (!r || String(r.row_kind || '').toLowerCase() === 'footer') return;
        const a = actualCostInr(r);
        if (a !== null && a > 0) {
            r.actual_cost = a;
            r.po_unit_cost = a;
        }
        if (needsMapping(r)) return;
        // Keep the server's cost-variance EXCEPTION (PO currency vs INR budget — local compare would flip it to PASS)
        if (!r.manual_match && String(r.status || '').toUpperCase().replace(/\s+/g, '_') === 'EXCEPTION') return;
        const budget = budgetForCompare(r);
        const actual = actualForCompare(r);
        if (budget !== null && budget > 0 && actual !== null && actual > 0) {
            r.variance_pct = Math.round((((actual - budget) / budget) * 100) * 100) / 100;
            if (actual <= budget + 0.005) {
                r.status = 'PASS';
                if (!r.validation_result || /need|review|fail|exception/i.test(String(r.validation_result))) {
                    r.validation_result = 'PASS';
                }
                r.cost_mismatch = false;
            } else {
                r.status = 'NEEDS_REVIEW';
                r.validation_result = 'Need to Review — actual exceeds costing budget';
                r.cost_mismatch = true;
            }
        }
    }

    /**
     * ACTUAL_COST (Exiting view):
     *   EA            → TotValue / Qty
     *   GRS / GRO / GR → (TotValue / Qty) / 144 × CONVR
     *   YD            → (TotValue / Qty) / 0.914 × CONVR
     *   otherwise     → TotValue / Qty
     */
    function actualCostConvr(r) {
        const fx = sourceConvr(r);
        return (fx !== null && fx > 0) ? fx : 1;
    }

    function actualCostInr(r) {
        if (!r) return null;
        const tot = positiveNum(r.totvalue) ?? positiveNum(r.net_value) ?? positiveNum(r.so_wise_po_val);
        const qty = positiveNum(r.tot_poqty) ?? positiveNum(r.po_qty) ?? positiveNum(r.order_qty);
        let unit = null;
        if (tot != null && qty != null && qty > 0) {
            unit = tot / qty;
        } else {
            unit = nVal(r.porate ?? r.net_price);
        }
        if (unit === null || unit <= 0) {
            const stored = nVal(r.actual_cost ?? r.po_unit_cost);
            return (stored !== null && stored > 0) ? stored : null;
        }
        const buom = String(r.buom || r.ouom || r.quoted_uom || '').toUpperCase().trim();
        const convr = actualCostConvr(r);
        let raw = unit;
        if (buom === 'GRS' || buom === 'GRO' || buom === 'GR') {
            raw = (unit / 144) * convr;
        } else if (buom === 'YD' || buom === 'YDS' || buom === 'YARD') {
            raw = (unit / 0.914) * convr;
        }
        // EA and any other BUOM → TotValue/Qty (no extra factor)
        const out = Math.round(raw * 10000) / 10000;
        return out > 0 ? out : null;
    }

    function actualForCompare(r) {
        if (!r) return null;
        const a = actualCostInr(r);
        if (a !== null && a > 0) return a;
        const stored = nVal(r.actual_cost) ?? nVal(r.po_unit_cost);
        return (stored !== null && stored > 0) ? stored : null;
    }

    /** Same RESULT buckets as purchase-order costing workbench. */
    function rowStatusDisplay(r) {
        if (!r || String(r.row_kind || '').toLowerCase() === 'footer') {
            return { key: 'ok', cls: 'is-ok', icon: 'check_circle', label: 'Valid' };
        }
        // Empty costing (no zCOST item / budget) → Mapping Required (not Need to Review)
        if (needsMapping(r) || !hasCostingLink(r)) {
            return { key: 'mapping', cls: 'is-mapping', icon: 'error', label: 'Mapping Required' };
        }
        const budget = budgetForCompare(r);
        const actual = actualForCompare(r);
        if (budget !== null && budget > 0 && actual !== null && actual > 0) {
            if (actual > budget + 0.005) {
                return { key: 'warn', cls: 'is-warn', icon: 'warning', label: 'Need to Review' };
            }
            return { key: 'ok', cls: 'is-ok', icon: 'check_circle', label: 'Valid' };
        }
        const st = String(r.status || '').toUpperCase().replace(/\s+/g, '_');
        if (st === 'PASS' || st === 'VALID') {
            return { key: 'ok', cls: 'is-ok', icon: 'check_circle', label: 'Valid' };
        }
        if (st === 'NEEDS_REVIEW' || st === 'AMBIGUOUS' || st === 'EXCEPTION' || st === 'FAIL') {
            return { key: 'warn', cls: 'is-warn', icon: 'warning', label: 'Need to Review' };
        }
        // Mapped but missing actual/budget numbers — still Valid if API says PASS
        if (/^pass\b/i.test(String(r.validation_result || ''))) {
            return { key: 'ok', cls: 'is-ok', icon: 'check_circle', label: 'Valid' };
        }
        return { key: 'warn', cls: 'is-warn', icon: 'warning', label: 'Need to Review' };
    }

    function itemStatus(rows) {
        let mapping = 0;
        let warn = 0;
        let ok = 0;
        rows.forEach((r) => {
            const st = rowStatusDisplay(r);
            if (st.key === 'mapping') mapping += 1;
            else if (st.key === 'warn' || st.key === 'fail') warn += 1;
            else ok += 1;
        });
        if (mapping) return { key: 'mapping', cls: 'is-mapping', icon: 'error', label: 'Mapping Required' };
        if (warn) return { key: 'warn', cls: 'is-warn', icon: 'warning', label: 'Need to Review' };
        return { key: 'ok', cls: 'is-ok', icon: 'check_circle', label: 'Valid' };
    }

    function applyCostLineToRow(r, line) {
        if (!r || !line) return;
        const rawLineBudget = lineBudgetPerGmt(line);
        const lineBudget = (rawLineBudget !== null && rawLineBudget > 0) ? rawLineBudget : null;
        const tempfinBudget = nVal(r.budget_cost_per_gmt ?? r.expected_unit_cost);
        const finalBudget = (lineBudget !== null && lineBudget > 0)
            ? lineBudget
            : ((tempfinBudget !== null && tempfinBudget > 0) ? tempfinBudget : null);

        r.zcost_item = String(line.zcost_item || line.item || line.costing_item_no || '');
        r.cost_item = r.zcost_item;
        r.costing_item_no = r.zcost_item;
        r.costing_quotation_no = String(line.costing_quotation_no || line.quotation_no || line.parent_quotation_no || '');
        r.maktx = String(line.maktx || line.description || '');
        r.cost_description = r.maktx;
        // Prefer ZSECTION so Packing/Tags/Others under Trims show correctly (not sheet "Trim")
        r.cost_section = String(line.zsection || line.section || '');
        r.zsection = String(line.zsection || line.section || '');
        r.gross = positiveNum(line.gross) ?? r.gross;
        r.net = positiveNum(line.net) ?? r.net;
        r.purp = positiveNum(line.purp) ?? r.purp;
        r.budget_per_price = positiveNum(line.purp) ?? r.budget_per_price;
        const totalInr = nVal(line.total_inr);
        if (totalInr !== null) {
            r.total_inr = totalInr;
            r.cost_total_inr = totalInr;
            r.budget_inr = totalInr;
            r.budget_cost_per_piece = Math.round(totalInr * 10000) / 10000;
        }
        // Exiting Data Budget Consumption prefers GROSS
        if (positiveNum(line.gross) != null) {
            r.budgeted_cons = positiveNum(line.gross);
        }
        if (line.currency || line.curunit) {
            r.budget_currency = String(line.currency || line.curunit);
            r.curunit = String(line.curunit || line.currency);
        }
        if (nVal(line.convr) !== null && nVal(line.convr) > 0) {
            r.convr = nVal(line.convr);
            r.budget_conv_rt = nVal(line.convr);
        }
        if (finalBudget !== null && finalBudget > 0) {
            r.budget_cost_per_gmt = finalBudget;
            r.expected_unit_cost = finalBudget;
        }
        const lineUom = sanitizeUom(line.buom || line.unit || line.uom);
        if (lineUom) r.buom = lineUom;
        if (!sanitizeUom(r.ouom) && lineUom) {
            r.ouom = lineUom;
        }
        r.manual_match = true;
        r.needs_manual_match = false;
        r.family_mismatch = false;
        r._zcost_pending = false;
        r.matched_quotation = String(line.quotation_no || line.costing_quotation_no || '');
        r.matched_line_no = String(line.line_no || '');
        syncRowActualAndStatus(r);
        if (String(r.status || '').toUpperCase() === 'PASS') {
            r.validation_result = 'PASS — manually matched to zCOST line';
        }
    }

    function applySavedManualMappings(maps, records) {
        if (!Array.isArray(maps) || !maps.length || !Array.isArray(records)) return records;
        const byItem = new Map();
        maps.forEach((m) => {
            if (!m) return;
            const item = String(m.po_item || '').replace(/\D/g, '').replace(/^0+/, '') || String(m.po_item || '').trim();
            if (!item) return;
            const mat = String(m.material || '').trim().toLowerCase();
            byItem.set(`${item}|${mat}`, m);
            if (!byItem.has(`${item}|`)) byItem.set(`${item}|`, m);
        });
        records.forEach((r) => {
            if (!r || String(r.row_kind || '').toLowerCase() === 'footer') return;
            if (hasCostingLink(r)) {
                r.needs_manual_match = false;
                return;
            }
            const item = String(r.poitem || r.po_item || '').replace(/\D/g, '').replace(/^0+/, '')
                || String(r.poitem || r.po_item || '').trim();
            const mat = String(r.material || '').trim().toLowerCase();
            const m = byItem.get(`${item}|${mat}`) || byItem.get(`${item}|`) || null;
            if (!m) return;
            const zItem = String(m.zcost_item || '').trim();
            const maktx = String(m.maktx || '').trim();
            // Never re-apply a saved FLAT PACKED / non-QR map onto a QR LABEL PO
            if (rowIsQrLabel(r) && maktx && !lineIsQrLabel({ maktx, description: maktx, item: zItem })) {
                return;
            }
            const section = String(m.zsection || '').trim();
            if (/^packing$/i.test(section)) return; // Packing lines are never mapped — Trims only
            const quote = String(m.quotation_no || '').trim();
            if (zItem) {
                r.zcost_item = zItem;
                r.cost_item = zItem;
                r.costing_item_no = zItem;
            }
            if (maktx) {
                r.maktx = maktx;
                r.cost_description = maktx;
            }
            if (section) {
                r.zsection = section;
                r.cost_section = section;
            }
            if (quote) {
                r.costing_quotation_no = quote;
                r.matched_quotation = quote;
            }
            const tot = nVal(m.total_inr);
            const gross = nVal(m.gross);
            if (tot !== null && tot > 0) {
                r.total_inr = tot;
                r.budget_cost_per_piece = tot;
            }
            if (tot !== null && tot > 0) {
                if (gross !== null && gross > 0) r.gross = gross;
                r.budget_cost_per_gmt = Math.round(tot * 10000) / 10000;
                r.expected_unit_cost = r.budget_cost_per_gmt;
            } else if (nVal(m.budget_cost_per_gmt) > 0) {
                r.budget_cost_per_gmt = nVal(m.budget_cost_per_gmt);
                r.expected_unit_cost = r.budget_cost_per_gmt;
            }
            if (m.matched_line_key) r.matched_line_key = String(m.matched_line_key);
            r.manual_match = true;
            r.needs_manual_match = false;
            r.family_mismatch = false;
            r._zcost_pending = false;
            if (!r.status || /not_matched|mapping/i.test(String(r.status))) {
                r.status = 'PASS';
                r.validation_result = 'PASS — saved manual mapping';
            }
        });
        return records;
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
                    po_item: key,
                    material: r.material || '',
                    name: r.material_desc || r.mat_desc || r.description || r.maktx || r.material || `Item ${key}`,
                    uom: r.ouom || r.unit || r.buom || 'EA',
                    currency: String(r.po_currency || r.currency || 'INR').trim() || 'INR',
                    po_qty: 0,
                    po_rate: Number(r.porate || r.net_price || 0) || 0,
                    // Net Price on aside = line NetPriceAmount (TOTVALUE), not unit PORATE
                    net_price: Number(r.totvalue || r.net_value || r.so_wise_po_val || 0) || 0,
                    bom_qty: 0,
                    costing_rate: 0,
                    costing_rate_n: 0,
                    rows: [],
                });
            }
            const it = map.get(key);
            it.rows.push(r);
            if (it.rows.length === 1) {
                it.po_qty = Number(r.tot_poqty || r.po_qty || r.order_qty || 0) || 0;
                it.po_rate = Number(r.porate || r.net_price || 0) || it.po_rate;
                const lineNet = Number(r.totvalue || r.net_value || r.so_wise_po_val || 0) || 0;
                it.net_price = lineNet > 0
                    ? lineNet
                    : (it.po_qty > 0 && it.po_rate > 0 ? Number((it.po_qty * it.po_rate).toFixed(2)) : 0);
                it.uom = r.ouom || r.unit || r.buom || it.uom;
                it.currency = String(r.po_currency || r.currency || it.currency || 'INR').trim() || 'INR';
                it.material = r.material || it.material;
            }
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
            it.status = itemStatus(it.rows);
            return it;
        });
    }

    async function fetchValidatePayload(poNum) {
        const params = new URLSearchParams({
            po: poNum,
            mat_cat: selectedMat(),
            mode: 'validated',
            _: String(Date.now()),
        });
        const res = await fetch(`${cfg.validateUrl}?${params}`, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
            cache: 'no-store',
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.success === false) {
            throw new Error(json?.message || json?.error || 'Validation failed');
        }
        return json;
    }

    function applyValidatePayload(json) {
        validatePayload = json.data || json;
        // Live CDS / validate approved_status only — never keep a sticky Approved from workbench session
        const liveApproved = String(
            validatePayload.approved_status
            || validatePayload.header?.approved_status
            || 'NotApproved'
        );
        validatePayload.approved_status = liveApproved;
        if (validatePayload.header && typeof validatePayload.header === 'object') {
            validatePayload.header.approved_status = liveApproved;
        }
        try {
            const d = digits(activePo || validatePayload.header?.purchase_order || '');
            if (d) {
                const key = `pcwApproved:${d}`;
                const st = liveApproved.toLowerCase().replace(/\s+/g, '');
                if (st.includes('not') || st === '' || st === 'notapproved') {
                    sessionStorage.setItem(key, 'NotApproved');
                }
            }
        } catch (_) { /* ignore */ }
        // Prefer full expand lines for Map Costing (validated-only cost_lines is often empty)
        const allLines = Array.isArray(validatePayload.all_cost_lines)
            ? validatePayload.all_cost_lines
            : [];
        const modeLines = Array.isArray(validatePayload.cost_lines)
            ? validatePayload.cost_lines
            : [];
        costLines = allLines.length ? allLines : modeLines;
        const records = Array.isArray(validatePayload.records) ? validatePayload.records : [];
        prepareValidateRecords(validatePayload);
        const prepared = Array.isArray(validatePayload.records) ? validatePayload.records : records;
        chargesSummary = validatePayload.summary
            ? { ...validatePayload.summary, _fromSap: false }
            : null;
        asideItems = buildAsideItems(prepared);
        // Keep bulk list System Validation in sync with detail (Valid vs Mapping Required)
        const poForCache = digits(activePo || validatePayload.header?.purchase_order || '');
        if (poForCache) cacheListValidateResult(poForCache, validatePayload);
        return prepared;
    }

    function emptyPoHint(poNum) {
        const d = digits(poNum);
        if (d.length > 0 && d.length < 10) {
            return `PO ${d} looks incomplete (${d.length}/10 digits). Enter the full 10-digit PO from Costing Workbench (same PURCH ORD NO shown there).`;
        }
        return `No PO items found for ${d || '—'}. Check the full PO number and try again.`;
    }

    /**
     * @param {string} po
     * @param {{ force?: boolean, quiet?: boolean, keepItem?: boolean }} [opts]
     */
    async function openPo(po, opts = {}) {
        const clean = digits(po);
        if (!clean) {
            const err = $('pscLookupError');
            if (err) {
                err.hidden = false;
                err.textContent = 'Enter a valid purchase order number.';
            }
            return;
        }
        // Keep significant digits; SAP POs are typically 10 digits (left-zero padded in OData)
        activePo = clean.replace(/^0+/, '') || clean;
        if ($('pscHdrPo')) $('pscHdrPo').value = activePo;
        if ($('pscPoInput')) $('pscPoInput').value = activePo;
        showDetail();
        setUrlPo(activePo);

        const force = opts.force === true;
        const quiet = opts.quiet === true;
        const keepItemKey = opts.keepItem ? String(activeItemKey || '') : '';
        if (force) clearValidateCache(activePo);

        try {
            // Reuse session validate cache — avoid calling /validate again for the same PO.
            const cachedPayload = force ? null : getCachedValidatePayload(activePo);
            let json;
            if (cachedPayload) {
                // Memory hit is instant — never leave a full-page spinner on cache opens.
                json = { success: true, data: cachedPayload };
                applyValidatePayload(json);
            } else {
                if (!quiet) {
                    setLoading(true, `Validating PO ${activePo}…`, {
                        mode: 'detail',
                        immediate: true,
                    });
                }
                json = await fetchValidatePayload(activePo);
                applyValidatePayload(json);
            }

            // Incomplete short PO → retry left-padded 10-digit (same as SAP EBELN)
            if (!asideItems.length && activePo.length < 10) {
                const padded = activePo.padStart(10, '0');
                if (padded !== activePo) {
                    const cachedPadded = force ? null : getCachedValidatePayload(padded);
                    if (!cachedPadded && !quiet) {
                        setLoading(true, `Validating PO ${padded}…`, {
                            mode: 'detail',
                            immediate: true,
                        });
                    }
                    try {
                        const paddedJson = cachedPadded
                            ? { success: true, data: cachedPadded }
                            : await fetchValidatePayload(padded);
                        const paddedRecords = applyValidatePayload(paddedJson);
                        if (paddedRecords.length) {
                            activePo = padded.replace(/^0+/, '') || padded;
                            if ($('pscHdrPo')) $('pscHdrPo').value = activePo;
                            if ($('pscPoInput')) $('pscPoInput').value = activePo;
                            setUrlPo(activePo);
                            json = paddedJson;
                        }
                    } catch (_) {
                        // keep first empty result / original error path
                    }
                }
            }

            renderDetailShell();
            syncPassButton();
            if (asideItems.length) {
                const nextKey = keepItemKey && asideItems.some((it) => it.key === keepItemKey)
                    ? keepItemKey
                    : asideItems[0].key;
                selectItem(nextKey, { openMap: false });
                void loadChargesFromSap(activePo);
            } else {
                renderEmptyItem();
                const apiErr = String(
                    validatePayload.error
                    || validatePayload.flow?.step3_error
                    || validatePayload.costing?.error
                    || json?.message
                    || ''
                ).trim();
                const hint = emptyPoHint(activePo);
                toast(apiErr && !/no items|not found|empty/i.test(apiErr) ? apiErr : hint, 6000);
            }
        } catch (err) {
            toast(err.message || 'Unable to open PO');
            validatePayload = null;
            costLines = [];
            asideItems = [];
            chargesSummary = null;
            renderDetailShell();
            renderEmptyItem();
            syncPassButton();
        } finally {
            setLoading(false);
        }
    }

    /** After manual map: refresh from SAP without blocking the UI on a full-page spinner. */
    async function softRefreshActivePo() {
        const po = activePo;
        if (!po) return;
        clearValidateCache(po);
        try {
            const json = await fetchValidatePayload(po);
            if (digits(activePo) !== digits(po)) return;
            applyValidatePayload(json);
            renderDetailShell();
            const keep = String(activeItemKey || '');
            const nextKey = keep && asideItems.some((it) => it.key === keep)
                ? keep
                : (asideItems[0]?.key || '');
            if (nextKey) selectItem(nextKey, { openMap: false });
            syncPassButton();
            void loadChargesFromSap(po, { force: true });
        } catch (_) {
            // Keep the locally applied mapping UI if silent refresh fails.
        } finally {
            setLoading(false);
        }
    }

    function overallAllPass() {
        if (!asideItems.length) return false;
        return asideItems.every((it) => it.status && it.status.key === 'ok');
    }

    function syncPassButton() {
        const btn = $('pscPassBtn');
        const statusEl = $('pscPassStatus');
        const sapBtn = $('pscSapRevertBtn');
        const portalBtn = $('pscPortalRevertBtn');
        // Prefer live CDS field when present (permanent: never invent Approved from UI Valid checks)
        const approvedRaw = String(
            validatePayload?.approved_status
            || validatePayload?.header?.approved_status
            || validatePayload?.header?.ApprovedStatus
            || 'NotApproved'
        );
        const approvedKey = approvedRaw.toLowerCase().replace(/\s+/g, '');
        // "notapproved" contains "approv" — reject "not" first
        const isApproved = approvedKey !== ''
            && !approvedKey.includes('not')
            && (approvedKey === 'approved'
                || approvedKey === 'a'
                || approvedKey === 'x'
                || approvedKey === 'true'
                || approvedKey === '1');
        const canPassApi = validatePayload?.summary?.can_pass_po;
        const hasMapping = asideItems.some((it) => it.status.key === 'mapping');
        const allPass = overallAllPass();
        const inDetail = page.classList.contains('is-psc-detail') && !!activePo;
        const canPassNow = cfg.canPass && inDetail && !isApproved && allPass
            && !hasMapping && canPassApi !== false;

        let statusText = 'STATUS : —';
        let statusCls = '';
        if (inDetail) {
            if (!asideItems.length) {
                statusText = 'STATUS : No Data';
                statusCls = 'is-partial';
            } else if (isApproved) {
                statusText = 'STATUS : Approved';
                statusCls = 'is-passed';
            } else if (hasMapping) {
                statusText = 'STATUS : Mapping Required';
                statusCls = 'is-pending';
            } else if (!allPass) {
                statusText = 'STATUS : Need Review';
                statusCls = 'is-partial';
            } else {
                statusText = 'STATUS : NotApproved';
                statusCls = 'is-pending';
            }
        }
        if (statusEl) {
            statusEl.textContent = statusText;
            statusEl.className = `pcw-cb-status${statusCls ? ` ${statusCls}` : ''}`;
        }

        // Pass PO — hide once Approved or when no items loaded
        if (btn) {
            const showPass = inDetail && cfg.canPass && !isApproved && asideItems.length > 0;
            btn.hidden = !showPass;
            btn.disabled = !canPassNow;
            btn.textContent = 'PASS PO';
            btn.title = !cfg.canPass
                ? 'No permission to Pass PO'
                : isApproved
                    ? 'PO already approved'
                    : (!asideItems.length
                        ? 'No PO items loaded'
                        : (hasMapping
                            ? 'Map all required items before Pass PO'
                            : (!allPass
                                ? 'All items must be Valid before Pass PO'
                                : (canPassApi === false ? 'Validation exceptions remain' : 'Pass PO'))));
        }

        // SAP Revert — only when Approved
        if (sapBtn) {
            const showSap = inDetail && cfg.canSapRevert && isApproved;
            sapBtn.hidden = !showSap;
            sapBtn.disabled = !showSap;
            sapBtn.title = !cfg.canSapRevert
                ? 'No permission to SAP Revert'
                : !isApproved
                    ? 'SAP Revert is available only when STATUS is Approved'
                    : 'SAP Revert — POApprovalSet Value = ""';
        }

        // Portal Revert — available whenever a PO is open (clears portal log/PDF)
        if (portalBtn) {
            const showPortal = inDetail && cfg.canPortalRevert;
            portalBtn.hidden = !showPortal;
            portalBtn.disabled = !showPortal;
            portalBtn.title = !cfg.canPortalRevert
                ? 'No permission to Portal Revert'
                : 'Portal Revert — delete po_release_log + PO PDF files';
        }

        syncItemActions();
    }

    function renderDetailShell() {
        const summary = validatePayload?.summary || {};

        let validCount = 0;
        let mappingCount = 0;
        let reviewCount = 0;
        asideItems.forEach((it) => {
            const key = it?.status?.key || 'ok';
            if (key === 'mapping') mappingCount += 1;
            else if (key === 'warn' || key === 'fail') reviewCount += 1;
            else validCount += 1;
        });
        if ($('pscSumValid')) $('pscSumValid').textContent = String(validCount);
        if ($('pscSumMapping')) $('pscSumMapping').textContent = String(mappingCount);
        if ($('pscSumReview')) $('pscSumReview').textContent = String(reviewCount);
        if ($('pscSumValue')) {
            $('pscSumValue').textContent = money(
                summary.total_po_value ?? summary.grand_total ?? summary.sub_total
            );
        }

        if ($('pscAsideCount')) $('pscAsideCount').textContent = String(asideItems.length);
        const list = $('pscAsideList');
        if (list) {
            if (!asideItems.length) {
                const emptyMsg = activePo
                    ? `No PO items returned for ${activePo}.`
                    : 'Search a purchase order to load PO items here.';
                list.innerHTML = `<div class="pwv-aside-empty">${esc(emptyMsg)}</div>`;
            } else {
                list.innerHTML = asideItems.map((it) => {
                    const k = esc(it.key);
                    const asideBtn = (key, html, extraClass = '') => (
                        `<button type="button" class="pcw-formula-cell pwv-aside-val${extraClass ? ` ${extraClass}` : ''}"`
                        + ` data-explain="${esc(key)}" data-item-key="${k}">${html}</button>`
                    );
                    return `
                    <div class="pwv-aside-item${it.key === activeItemKey ? ' is-on' : ''}"
                            role="option" tabindex="0" data-key="${k}"
                            aria-selected="${it.key === activeItemKey ? 'true' : 'false'}"
                            title="${esc(it.name || it.material || '')}">
                        <header class="pwv-aside-card-head">
                            ${asideBtn('poitem', `<span class="pwv-aside-num">${esc(it.po_item || '—')}</span>`)}
                            <span class="material-icons-round pwv-aside-ico ${it.status.cls}" aria-hidden="true">${it.status.icon}</span>
                        </header>
                        <div class="pwv-aside-mat">
                            <span class="pwv-aside-k">PO Material</span>
                            ${asideBtn('material', `<strong>${esc(it.material || '—')}</strong>`)}
                            ${asideBtn('mat_desc', `<small>${esc(it.name || '')}</small>`)}
                        </div>
                    </div>
                `;
                }).join('');
            }
        }

        fillChargesPanel(chargesSummary || summary);
        syncPassButton();
    }

    function emptyCharges() {
        return {
            other: 0, freight: 0, moq: 0, screen: 0, bank: 0,
            discount: 0, sgst: 0, cgst: 0, igst: 0, total: 0,
        };
    }

    function round2(n) {
        return Math.round((Number(n) || 0) * 100) / 100;
    }

    function moneyPlain(n) {
        return Number(n || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    }

    function fillChargesPanel(summary) {
        const panel = $('pscChargesPanel');
        const body = $('pscChargesBody');
        if (!panel || !body) return;
        const s = summary || {};
        const charges = (s.charges && typeof s.charges === 'object')
            ? s.charges
            : emptyCharges();
        const sub = Number(s.document_sub_total ?? s.sub_total ?? s.total_po_value) || 0;
        const grand = Number(s.grand_total);
        const grandVal = Number.isFinite(grand) && grand > 0
            ? grand
            : round2(sub + (Number(charges.total) || 0));
        const curr = s.currency || 'INR';
        if ($('pscChargeGrandCurr')) $('pscChargeGrandCurr').textContent = curr;

        const cols = [
            { key: 'sub', amount: sub, kind: 'sub' },
            { key: 'discount', amount: Number(charges.discount) || 0, kind: 'charge' },
            { key: 'freight', amount: Number(charges.freight) || 0, kind: 'charge' },
            { key: 'moq', amount: Number(charges.moq) || 0, kind: 'charge' },
            { key: 'other', amount: Number(charges.other) || 0, kind: 'charge' },
            { key: 'screen', amount: Number(charges.screen) || 0, kind: 'charge' },
            { key: 'bank', amount: Number(charges.bank) || 0, kind: 'charge' },
            { key: 'sgst', amount: Number(charges.sgst) || 0, kind: 'tax' },
            { key: 'cgst', amount: Number(charges.cgst) || 0, kind: 'tax' },
            { key: 'igst', amount: Number(charges.igst) || 0, kind: 'tax' },
            { key: 'total', amount: grandVal, kind: 'total' },
        ];

        body.innerHTML = `<tr>${cols.map((c) => {
            const active = c.kind !== 'sub' && c.kind !== 'total' && Math.abs(c.amount) > 0.0001;
            const cls = [
                'num',
                active ? 'is-active' : '',
                c.kind === 'sub' ? 'is-sub' : '',
                c.kind === 'tax' && active ? 'is-tax' : '',
                c.kind === 'total' ? 'is-total' : '',
            ].filter(Boolean).join(' ');
            return `<td class="${cls}" data-col-id="${esc(c.key)}" data-charge="${esc(c.key)}">${moneyPlain(c.amount)}</td>`;
        }).join('')}</tr>`;

        const chargesFoot = $('pscChargesFoot');
        if (chargesFoot) {
            chargesFoot.hidden = false;
            if ($('pscChargesTotGrand')) $('pscChargesTotGrand').textContent = moneyPlain(grandVal);
        }

        if ($('pscChargesStatus')) {
            const hasAny = cols.some((c) => c.kind !== 'sub' && c.kind !== 'total' && Math.abs(c.amount) > 0.0001);
            $('pscChargesStatus').textContent = chargesLoading
                ? 'Refreshing SAP charges…'
                : (hasAny
                    ? `Source: ${s.charges_source || s.source || 'to_Cond / to_GST'}`
                    : 'No additional charges on this PO');
        }
        chargesColUi.tagTable();
    }

    async function loadChargesFromSap(po, { force = false } = {}) {
        const poDigits = digits(po || activePo);
        if (!poDigits || chargesLoading) return;
        if (!force && chargesSummary?.charges && chargesSummary._fromSap) {
            fillChargesPanel(chargesSummary);
            return;
        }
        chargesLoading = true;
        fillChargesPanel(chargesSummary || validatePayload?.summary || {});
        try {
            const endpoint = cfg.chargesUrl || 'purchase-order/charges';
            const url = `${endpoint}${endpoint.includes('?') ? '&' : '?'}po=${encodeURIComponent(poDigits)}&_=${Date.now()}`;
            const res = await fetch(url, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
                cache: 'no-store',
            });
            const raw = await res.json().catch(() => ({}));
            const data = raw?.data && typeof raw.data === 'object' ? raw.data : raw;
            const apiCharges = (data && data.charges && typeof data.charges === 'object')
                ? data.charges
                : (raw.charges && typeof raw.charges === 'object' ? raw.charges : null);
            if (!apiCharges) {
                if ($('pscChargesStatus')) {
                    $('pscChargesStatus').textContent = raw?.message || 'Charges unavailable';
                }
                return;
            }
            const base = chargesSummary || validatePayload?.summary || {};
            const docSub = Number(data.document_sub_total ?? data.sub_total
                ?? raw?.document_sub_total ?? raw?.sub_total
                ?? base.document_sub_total ?? base.sub_total ?? base.total_po_value) || 0;
            const merged = {
                ...base,
                charges: apiCharges,
                charges_total: Number(apiCharges.total) || 0,
                document_sub_total: docSub,
                sub_total: docSub || Number(base.sub_total ?? base.total_po_value) || 0,
                currency: data.currency || raw.currency || base.currency || 'INR',
                charges_source: data.source || raw.source || 'Z_QuotationZCostCom+to_Cond+to_GST',
                _fromSap: true,
            };
            const sub = Number(merged.sub_total) || 0;
            merged.grand_total = Number(data.grand_total ?? raw?.grand_total) > 0
                ? Number(data.grand_total ?? raw?.grand_total)
                : round2(sub + (Number(apiCharges.total) || 0));
            chargesSummary = merged;
            if (validatePayload?.summary) {
                validatePayload.summary = {
                    ...validatePayload.summary,
                    charges: merged.charges,
                    charges_total: merged.charges_total,
                    document_sub_total: merged.document_sub_total,
                    sub_total: merged.sub_total,
                    grand_total: merged.grand_total,
                };
            }
            fillChargesPanel(merged);
            refreshExitingSummaryCharges();
        } catch (_) {
            if ($('pscChargesStatus')) {
                $('pscChargesStatus').textContent = 'Unable to refresh charges';
            }
        } finally {
            chargesLoading = false;
            fillChargesPanel(chargesSummary || validatePayload?.summary || {});
            refreshExitingSummaryCharges();
        }
    }

    /** Re-paint classic SUB-TOTAL / charges / TOTAL block after SAP charges load. */
    function refreshExitingSummaryCharges() {
        if ($('pscExitingModal') && !$('pscExitingModal').hidden) {
            syncExitingModalTable();
        }
    }

    function renderEmptyItem() {
        const hint = activePo ? emptyPoHint(activePo) : 'No item data.';
        if ($('pscItemStatus')) {
            $('pscItemStatus').textContent = 'No Data';
            $('pscItemStatus').className = 'pwv-result-badge is-warn';
        }
        syncChangeMapButton(null);
        ['pscMetPoQty', 'pscMetBom', 'pscMetVar', 'pscMetPoRate', 'pscMetCostRate'].forEach((id) => {
            if ($(id)) $(id).textContent = '—';
        });
        ['pscSoBody', 'pscBomBody', 'pscCostBody', 'pscExitingBody'].forEach((id) => {
            if ($(id)) {
                const cols = id === 'pscExitingBody' ? 30 : 12;
                $(id).innerHTML = activePo
                    ? `<tr class="pwv-empty-row"><td colspan="${cols}">${esc(hint)}</td></tr>`
                    : `<tr class="pwv-empty-row"><td colspan="${cols}">No item data.</td></tr>`;
            }
        });
        ['pscSoFoot', 'pscBomFoot', 'pscCostFoot', 'pscChargesFoot', 'pscExitingFoot', 'pscExitingModalFoot'].forEach((id) => {
            if ($(id)) $(id).hidden = true;
        });
        renderCoverage(null);
        renderChecks(null);
    }

    function selectItem(key, opts = {}) {
        activeItemKey = String(key || '');
        const item = asideItems.find((x) => x.key === activeItemKey) || null;
        document.querySelectorAll('#pscAsideList .pwv-aside-item').forEach((btn) => {
            const on = btn.getAttribute('data-key') === activeItemKey;
            btn.classList.toggle('is-on', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (!item) {
            renderEmptyItem();
            return;
        }
        if ($('pscItemStatus')) {
            const st = item.status || { key: 'ok', cls: 'is-ok', label: 'Valid' };
            const badgeCls = st.key === 'ok' ? 'is-ok' : (st.key === 'mapping' ? 'is-mapping' : 'is-warn');
            $('pscItemStatus').textContent = st.label;
            $('pscItemStatus').className = `pwv-result-badge ${badgeCls}`;
        }
        syncChangeMapButton(item);
        if ($('pscMetPoQty')) $('pscMetPoQty').textContent = `${qty(item.po_qty)} ${esc(item.uom)}`;
        if ($('pscMetBom')) $('pscMetBom').textContent = `${qty(item.bom_qty)} ${esc(item.uom)}`;
        if ($('pscMetVar')) {
            const sign = item.qty_var > 0 ? '+' : '';
            $('pscMetVar').textContent = `${sign}${qty(item.qty_var)} ${esc(item.uom)} (${sign}${num(item.qty_var_pct)}%)`;
            $('pscMetVar').classList.toggle('is-warn', item.qty_var < 0);
        }
        if ($('pscMetPoRate')) $('pscMetPoRate').textContent = `${money(item.po_rate)} / ${esc(item.uom)}`;
        if ($('pscMetCostRate')) $('pscMetCostRate').textContent = `${money(item.avg_costing_rate)} / ${esc(item.uom)}`;
        renderItemTabs(item);
        renderCoverage(item);
        renderChecks(item);
        // Mapping modal only when Mapping Required — never for already Valid / mapped items
        if (opts.openMap && itemNeedsMap(item)) {
            openMatchPicker(item);
        }
    }

    function formatExplainValue(key, r) {
        if (!r) return '—';
        if (key === 'status') return rowStatusDisplay(r).label;
        if (key === 'salordno') return String(r.salordno || r.sales_order || '—');
        if (key === 'style') return String(r.style || r.fg_material || r.Style || '—');
        if (key === 'fg_material_desc') {
            return String(
                r.styleDec || r.StyleDec || r.fg_material_desc || r.style_description || '—'
            );
        }
        if (key === 'so_qty' || key === 'fg_order_qty') {
            return String(nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? '—');
        }
        if (key === 'fg_qty_bom') {
            return String(
                nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom)
                ?? nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? '—'
            );
        }
        if (key === 'required_qty_bom' || key === 'reqqty') {
            return String(nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? '—');
        }
        if (key === 'consumption') {
            let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
            if (fgBom === null || fgBom <= 0) {
                fgBom = isPieceTrimRow(r)
                    ? 0
                    : (nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0);
            }
            const req = nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
            const cons = resolveBomConsumption(r, req, fgBom || 0);
            return cons > 0 ? String(cons) : '—';
        }
        if (key === 'total_req_with_cons') {
            let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
            if (fgBom === null || fgBom <= 0) {
                fgBom = isPieceTrimRow(r)
                    ? 0
                    : (nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0);
            }
            const req = nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
            const cons = resolveBomConsumption(r, req, fgBom || 0);
            return String(resolveBomTotalReq(req, fgBom || 0, cons));
        }
        if (key === 'total_so_qty') return String(nVal(r._total_so_qty) ?? nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? '—');
        if (key === 'so_wise_qty') return String(nVal(r._so_wise_qty) ?? nVal(r.so_wise_poqty) ?? '—');
        if (key === 'so_wise_value') return String(nVal(r._so_wise_value) ?? nVal(r.so_wise_po_val) ?? '—');
        if (key === 'waste') return String(nVal(r.waste) ?? nVal(r.wastage) ?? '—');
        if (key === 'budgeted_cons') {
            const cons = positiveNum(r.gross) ?? positiveNum(r.net) ?? positiveNum(r.budgeted_cons);
            return cons != null ? String(cons) : '—';
        }
        if (key === 'budget_per_price') {
            const purp = budgetPerPriceDisplay(r);
            return purp != null ? fmtStep(purp, 4) : '—';
        }
        if (key === 'budget_cost_per_gmt' || key === 'budget_inr' || key === 'total_inr') {
            // Strict TOTALINR (QR LABEL rows resolve live from cost lines)
            const totalInr = budgetCostPerGarmentDisplay(r);
            return totalInr != null ? fmtStep(totalInr, 4) : '—';
        }
        if (key === 'costing_rate') {
            const rate = costingRateDisplay(r);
            return rate != null ? fmtStep(rate, 4) : '—';
        }
        if (key === 'porate') return String(nVal(r.porate) ?? nVal(r.net_price) ?? '—');
        if (key === 'qty_variance') {
            const bomReq = nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
            const soPo = nVal(r.so_wise_poqty);
            const v = soPo !== null ? (soPo - bomReq) : null;
            return v === null ? '—' : String(v);
        }
        if (key === 'rate_variance') {
            const poRate = nVal(r.porate) ?? nVal(r.net_price) ?? 0;
            const costRate = nVal(r.budget_cost_per_gmt) ?? nVal(r.expected_unit_cost) ?? 0;
            return String(Number((poRate - costRate).toFixed(4)));
        }
        if (key === 'material') return String(r.material || '—');
        if (key === 'mat_desc') return String(r.mat_desc || r.material_desc || r.description || '—');
        if (key === 'matgroup') return String(r.matgroup || r.material_group || '—');
        if (key === 'ouom') return String(r.ouom || r.buom || '—');
        if (key === 'po_currency') return String(r.po_currency || r.currency || 'INR');
        if (key === 'budget_inr') return String(nVal(r.budget_inr) ?? nVal(r.cost_total_inr) ?? nVal(r.total_inr) ?? '—');
        if (key === 'budget_currency') return budgetCurrencyDisplay(r);
        if (key === 'budget_conv_rt') return fmtStep(budgetConvRtDisplay(r), 4);
        if (key === 'conv') return fmtStep(unitConvDisplay(r), 4);
        if (key === 'buom') return sanitizeUom(r.buom || r.quoted_uom || r.ouom) || '—';
        if (key === 'quotation') {
            return String(
                r.quotation
                || (Array.isArray(r.quotations) ? r.quotations[0] : '')
                || r.customer_quotation
                || '—'
            );
        }
        if (key === 'costing_quotation_no') return String(r.costing_quotation_no || r.quotation || r.vbeln || '—');
        if (key === 'zsection') return String(r.zsection || r.cost_section || '—');
        if (key === 'maktx') return String(r.maktx || r.cost_description || r.material_desc || '—');
        if (key === 'actual_cost') return String(actualCostInr(r) ?? nVal(r.actual_cost) ?? nVal(r.porate) ?? '—');
        if (key === 'variance_pct') return String(nVal(r.variance_pct) ?? '—');
        if (key === 'poitem') return String(r.poitem || r.po_item || '—');
        const raw = r[key];
        return raw === '' || raw == null ? '—' : String(raw);
    }

    /** UOM divisor for Actual PO Rate (INR): GRO / GRS = 144, YD = 0.914, else 1. */
    function inrRateUom(r) {
        const set = [r?.buom, r?.ouom, r?.unit, r?.quoted_uom].map((u) => String(u || '').toUpperCase().trim());
        return set.find((u) => ['GRS', 'GRO', 'GR', 'YD', 'YDS', 'YARD'].includes(u)) || '';
    }

    function inrRateDivisor(r) {
        const u = inrRateUom(r);
        if (u === 'GRS' || u === 'GRO' || u === 'GR') return 144;
        if (u === 'YD' || u === 'YDS' || u === 'YARD') return 0.914;
        return 1;
    }

    /** Actual PO Rate (INR) — Actual PO Rate × E.curr (CONVR); GRO ÷ 144, YD ÷ 0.914. */
    function explainInrFor(key, r) {
        const convrRaw = Number(budgetConvRtDisplay(r));
        const eCurr = convrRaw > 0 ? convrRaw : 1;
        const eTxt = fmtStep(eCurr, 4);
        if (key === 'porate_inr') {
            const tot = nVal(r.totvalue) ?? nVal(r.net_value) ?? nVal(r.net_price_amount);
            const q = nVal(r.tot_poqty) ?? nVal(r.po_qty) ?? nVal(r.order_qty);
            const rate = (tot != null && q) ? tot / q : (nVal(r.porate) ?? nVal(r.net_price) ?? 0);
            const div = inrRateDivisor(r);
            const uomTxt = inrRateUom(r);
            const val = fmtStep(Number(((rate / div) * eCurr).toFixed(4)), 4);
            const divTxt = div !== 1 ? ` ÷ ${div}` : '';
            const expr = (tot != null && q)
                ? `${money(tot)} ÷ ${qty(q)}${divTxt} × ${eTxt}`
                : `${fmtStep(rate, 4)}${divTxt} × ${eTxt}`;
            return {
                title: 'Actual PO Rate (INR)',
                desc: 'Actual PO Rate in INR = Actual PO Rate × E.curr (CONVR). GRO ÷ 144, YD ÷ 0.914.',
                formula: 'Actual PO Rate × E.curr (CONVR)  ·  GRO ÷ 144  ·  YD ÷ 0.914',
                formulaLabel: 'UI COLUMNS',
                example: 'Source: Z_QuotationZCostCom (NetPriceAmount / OrderQuantity) + ZCOSTI CONVR',
                steps: [
                    { label: 'UI columns', value: 'Actual PO Rate × E.curr (CONVR) · GRO ÷ 144 · YD ÷ 0.914' },
                    { label: 'Actual PO Rate (Total Value ÷ PO QTY)', value: fmtStep(rate, 4) },
                    { label: 'Total Value', value: tot != null ? money(tot) : '—' },
                    { label: 'PO QTY', value: q != null ? qty(q) : '—' },
                    ...(div !== 1 ? [{ label: `UOM ${uomTxt}`, value: `÷ ${div}` }] : []),
                    { label: 'E.curr (CONVR)', value: eTxt },
                    { label: 'Formula with values', value: expr },
                ],
                resultLabel: 'Actual PO Rate (INR)',
                resultExpr: `= ${expr} = ${val}`,
            };
        }
        const actual = actualCostInr(r) ?? nVal(r.actual_cost) ?? nVal(r.po_unit_cost);
        const aTxt = actual != null ? fmtStep(actual, 4) : '—';
        const val = actual != null ? fmtStep(Number((actual * eCurr).toFixed(4)), 4) : '—';
        return {
            title: 'Actual Cost (INR)',
            desc: 'Actual Cost in INR = PO Rate × CONSUMPTION (CONV applied) × E.curr (CONVR).',
            formula: 'Actual cost × E.curr (CONVR)',
            formulaLabel: 'UI COLUMNS',
            example: 'Source: Actual cost column + ZCOSTI CONVR',
            steps: [
                { label: 'UI columns', value: 'PO Rate × CONSUMPTION (CONV applied) × E.curr (CONVR)' },
                { label: 'Actual cost', value: aTxt },
                { label: 'E.curr (CONVR)', value: eTxt },
                ...(actual != null ? [{ label: 'Formula with values', value: `${aTxt} × ${eTxt}` }] : []),
            ],
            resultLabel: 'Actual Cost (INR)',
            resultExpr: actual != null ? `= ${aTxt} × ${eTxt} = ${val}` : '= —',
        };
    }

    /** PO Value / Budget / Actual Total — values stashed on the row by buildExitingRowHtml. */
    function explainTotalFor(key, r) {
        const so = nVal(r._so_wise_value);
        if (key === 'po_value') {
            return {
                title: 'PO Value',
                desc: 'PO Value = SO Wise PO Value (share of PO line Amount for this sale order).',
                formula: 'Total Value × Component Req. Qty ÷ Total SO QTY',
                formulaLabel: 'UI COLUMNS',
                example: 'Same value as the SO Wise PO Value column',
                steps: [
                    { label: 'UI columns', value: 'Total Value × Component Req. Qty (as per BOM) ÷ Total SO QTY' },
                    { label: 'SO Wise PO Value', value: so != null ? money(so) : '—' },
                ],
                resultLabel: 'PO Value',
                resultExpr: `= ${so != null ? money(so) : '—'}`,
            };
        }
        if (key === 'budget_total') {
            const b = nVal(r._budget_gmt_v);
            const q = nVal(r._total_req);
            const v = nVal(r._budget_total);
            const expr = (b != null && q != null) ? `${fmtStep(b, 4)} × ${qty(q)}` : '';
            return {
                title: 'Budget',
                desc: 'Budget = Budget Cost Per Garment × Total Req.Qty.',
                formula: 'Budget Cost Per Garment × Total Req.Qty',
                formulaLabel: 'UI COLUMNS',
                example: 'Source: ZCOSTI TOTALINR + BOM requirement',
                steps: [
                    { label: 'UI columns', value: 'Budget Cost Per Garment × Total Req.Qty' },
                    { label: 'Budget Cost Per Garment', value: b != null ? fmtStep(b, 4) : '—' },
                    { label: 'Total Req.Qty', value: q != null ? qty(q) : '—' },
                    ...(expr ? [{ label: 'Formula with values', value: expr }] : []),
                ],
                resultLabel: 'Budget',
                resultExpr: expr ? `= ${expr} = ${money(v)}` : '= —',
            };
        }
        const a = nVal(r._actual_inr_v);
        const q = nVal(r._so_wise_qty_v);
        const v = nVal(r._actual_total);
        const expr = (a != null && q != null) ? `${fmtStep(a, 4)} × ${qty(q)}` : '';
        return {
            title: 'Actual Total',
            desc: 'Actual Total = Actual Cost (INR) × SO Wise QTY.',
            formula: 'Actual Cost (INR) × SO Wise QTY',
            formulaLabel: 'UI COLUMNS',
            example: 'Source: Actual Cost (INR) column + SO Wise QTY column',
            steps: [
                { label: 'UI columns', value: 'Actual Cost (INR) × SO Wise QTY' },
                { label: 'Actual Cost (INR)', value: a != null ? fmtStep(a, 4) : '—' },
                { label: 'SO Wise QTY', value: q != null ? qty(q) : '—' },
                ...(expr ? [{ label: 'Formula with values', value: expr }] : []),
            ],
            resultLabel: 'Actual Total',
            resultExpr: expr ? `= ${expr} = ${money(v)}` : '= —',
        };
    }

    function explainFor(key, r) {
        if (key === 'po_value' || key === 'budget_total' || key === 'actual_total') return explainTotalFor(key, r);
        if (key === 'porate_inr' || key === 'actual_cost_inr') return explainInrFor(key, r);
        const meta = API_COL_REF[key];
        if (!meta) return null;
        const original = formatExplainValue(key, r);
        const steps = [
            { label: 'SAP API column', value: meta.api },
            { label: 'Entity', value: meta.source },
            { label: 'Original value', value: original },
        ];

        if (key === 'porate' || key === 'tot_poqty') {
            const poQty = nVal(r.tot_poqty) ?? nVal(r.order_qty) ?? nVal(r.po_qty);
            const net = nVal(r.totvalue) ?? nVal(r.net_price_amount) ?? nVal(r.net_amount);
            const rate = nVal(r.porate) ?? nVal(r.net_price);
            steps.push({ label: 'OrderQuantity (PO Qty)', value: poQty === null ? '—' : String(poQty) });
            steps.push({ label: 'NetPriceAmount', value: net === null ? '—' : String(net) });
            if (key === 'porate' && poQty && net !== null) {
                steps.push({
                    label: 'Formula',
                    value: `NetPriceAmount ${net} ÷ OrderQuantity ${poQty} = ${rate ?? Number((net / poQty).toFixed(4))}`,
                });
            }
        }
        if (key === 'fg_qty_bom' || key === 'consumption' || key === 'total_req_with_cons'
            || key === 'so_wise_qty' || key === 'so_wise_value') {
            let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
            if (fgBom === null || fgBom <= 0) {
                fgBom = isPieceTrimRow(r)
                    ? 0
                    : (nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0);
            }
            const req = nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
            const cons = resolveBomConsumption(r, req, fgBom || 0);
            const totalReq = resolveBomTotalReq(req, fgBom || 0, cons);
            const totalSo = nVal(r._total_so_qty) ?? req;
            const orderQty = nVal(r.tot_poqty) ?? nVal(r.order_qty) ?? nVal(r.po_qty) ?? 0;
            const poRate = nVal(r.porate) ?? nVal(r.net_price) ?? 0;
            const soWiseQty = resolveBomSoWiseQty(orderQty, req, totalSo);
            steps.push({ label: 'FG_HEAD_QTY (FG QTY BOM)', value: String(fgBom) });
            steps.push({ label: 'Required QTY (BOM)', value: String(req) });
            steps.push({ label: 'CONSUMPTION', value: String(cons) });
            if (key === 'total_req_with_cons') {
                steps.push({ label: 'Total Req.Qty with Consumption', value: String(totalReq) });
            }
            if (key === 'so_wise_qty' || key === 'so_wise_value') {
                steps.push({ label: 'OrderQuantity', value: String(orderQty) });
                steps.push({ label: 'Component Req. Qty (as per BOM)', value: String(req) });
                steps.push({ label: 'Total SO QTY', value: String(totalSo) });
                steps.push({
                    label: 'SO Wise QTY',
                    value: `${orderQty} × ${req} ÷ ${totalSo} = ${soWiseQty}`,
                });
            }
            if (key === 'so_wise_value') {
                const conv = (!r.conv_defaulted && nVal(r.conv) !== null && nVal(r.conv) > 0)
                    ? nVal(r.conv)
                    : 1;
                const soWiseVal = Number((poRate * soWiseQty * conv).toFixed(2));
                steps.push({ label: 'Per Rate (PO)', value: String(poRate) });
                steps.push({ label: 'SO Wise QTY', value: String(soWiseQty) });
                steps.push({ label: 'CONV', value: String(conv) });
                steps.push({
                    label: 'SO Wise PO Value',
                    value: `${poRate} × ${soWiseQty} × ${conv} = ${soWiseVal}`,
                });
            }
        }
        if (key === 'qty_variance') {
            const bomReq = nVal(r.reqqty) ?? nVal(r.req_bom_quantity);
            const soPo = nVal(r.so_wise_poqty) ?? nVal(r.tot_poqty) ?? nVal(r.order_qty);
            steps.push({ label: 'OrderQuantity / SO-wise PO qty', value: soPo === null ? '—' : String(soPo) });
            steps.push({ label: 'ReqBOMQuantity', value: bomReq === null ? '—' : String(bomReq) });
        }
        if (key === 'rate_variance') {
            const poRate = nVal(r.porate) ?? nVal(r.net_price);
            const costRate = nVal(r.budget_cost_per_gmt) ?? nVal(r.expected_unit_cost);
            steps.push({ label: 'PO rate (NetPriceAmount/OrderQuantity)', value: poRate === null ? '—' : String(poRate) });
            steps.push({ label: 'Costing rate (TOTALINR/GROSS)', value: costRate === null ? '—' : String(costRate) });
        }
        if (key === 'costing_rate' || key === 'budget_per_price' || key === 'budget_conv_rt' || key === 'budget_currency') {
            const purp = budgetPerPriceDisplay(r);
            const fx = budgetConvRtDisplay(r);
            const srcCurr = budgetCurrencyDisplay(r);
            const rate = costingRateDisplay(r);
            steps.push({ label: 'PURP → Budget Per.Price', value: purp == null ? '—' : fmtStep(purp, 4) });
            steps.push({ label: 'CURUNIT → Budget Currency', value: srcCurr });
            steps.push({ label: 'CONVR → Budget Conv RT', value: fmtStep(fx, 4) });
            if (key === 'costing_rate') {
                steps.push({
                    label: 'COSTING RATE (PURP × CONVR)',
                    value: rate == null ? '—' : `${fmtStep(purp, 4)} × ${fmtStep(fx, 4)} = ${fmtStep(rate, 4)}`,
                });
            }
        }
        let actualResultExpr = null;
        if (key === 'actual_cost') {
            const tot = positiveNum(r.totvalue) ?? positiveNum(r.net_value) ?? positiveNum(r.so_wise_po_val);
            const qty = positiveNum(r.tot_poqty) ?? positiveNum(r.po_qty) ?? positiveNum(r.order_qty);
            const buom = String(r.buom || r.ouom || r.quoted_uom || 'EA').toUpperCase().trim() || 'EA';
            const unit = (tot != null && qty != null && qty > 0)
                ? Number((tot / qty).toFixed(4))
                : (nVal(r.porate) ?? nVal(r.net_price));
            const actual = actualCostInr(r);
            const convr = actualCostConvr(r);
            const isGrs = buom === 'GRS' || buom === 'GRO' || buom === 'GR';
            const isYd = buom === 'YD' || buom === 'YDS' || buom === 'YARD';
            const totTxt = tot == null ? '—' : fmtStep(tot, 4);
            const qtyTxt = qty == null ? '—' : fmtStep(qty, 4);
            const unitTxt = unit == null ? '—' : fmtStep(unit, 4);
            const actualTxt = actual == null ? '—' : fmtStep(actual, 4);
            const convrTxt = fmtStep(convr, 4);
            steps.push({ label: 'PO Total Value', value: totTxt });
            steps.push({ label: 'PO Qty', value: qtyTxt });
            steps.push({ label: 'BUOM', value: buom });
            steps.push({ label: 'CONVR', value: convrTxt });
            steps.push({
                label: 'Unit (TotValue ÷ Qty)',
                value: `${totTxt} ÷ ${qtyTxt} = ${unitTxt}`,
            });
            if (isGrs) {
                steps.push({
                    label: 'Formula (GRS)',
                    value: `(${totTxt} ÷ ${qtyTxt}) ÷ 144 × ${convrTxt} = ${actualTxt}`,
                });
                actualResultExpr = `= (${totTxt} ÷ ${qtyTxt}) ÷ 144 × ${convrTxt} = ${actualTxt}`;
            } else if (isYd) {
                steps.push({
                    label: 'Formula (YD)',
                    value: `(${totTxt} ÷ ${qtyTxt}) ÷ 0.914 × ${convrTxt} = ${actualTxt}`,
                });
                actualResultExpr = `= (${totTxt} ÷ ${qtyTxt}) ÷ 0.914 × ${convrTxt} = ${actualTxt}`;
            } else {
                steps.push({
                    label: 'Formula (EA / other)',
                    value: `${totTxt} ÷ ${qtyTxt} = ${actualTxt}`,
                });
                actualResultExpr = `= ${totTxt} ÷ ${qtyTxt} = ${actualTxt}`;
            }
        }
        if (key === 'conv') {
            const fx = nVal(r.budget_conv_rt) ?? nVal(r.convr);
            const shown = unitConvDisplay(r);
            steps.push({
                label: 'ZCOST API field',
                value: 'CONVR (FX) — maps to Budget Conv RT, not CONV',
            });
            steps.push({ label: 'CONVR / Budget Conv RT', value: fx === null ? '—' : String(fx) });
            steps.push({
                label: 'TEMPFIN CONV',
                value: (r.conv_defaulted || nVal(r.conv) === null)
                    ? 'Not in ZCOST — default 1 (same as Excel)'
                    : String(nVal(r.conv)),
            });
            steps.push({ label: 'UI CONV', value: fmtStep(shown, 4) });
        }
        if (key === 'status') {
            steps.push({ label: 'Row status', value: rowStatusDisplay(r).label });
        }

        const resultVal = key === 'actual_cost'
            ? String(actualCostInr(r) ?? original)
            : original;

        return {
            title: meta.api,
            desc: meta.desc || '',
            formula: meta.api,
            example: `Source: ${meta.source}`,
            steps,
            resultLabel: key === 'actual_cost' ? 'ACTUAL COST' : meta.api,
            resultExpr: actualResultExpr || `= ${resultVal}`,
        };
    }

    let suppressFormulaDocClose = false;

    function closeFormulaPop() {
        const pop = $('pscFormulaPop');
        if (pop) pop.hidden = true;
        document.querySelectorAll('.pcw-formula-cell.is-active, .pwv-metric.is-active').forEach((el) => {
            el.classList.remove('is-active');
        });
        formulaAnchor = null;
    }

    function positionFormulaPop(anchor) {
        const pop = $('pscFormulaPop');
        if (!pop || !anchor) return;
        pop.hidden = false;
        pop.style.zIndex = '1400';
        const rect = anchor.getBoundingClientRect();
        const pad = 10;
        const pw = pop.offsetWidth || 320;
        const ph = pop.offsetHeight || 240;
        let left = rect.left;
        let top = rect.bottom + 8;
        if (left + pw > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - pw - pad);
        if (top + ph > window.innerHeight - pad) top = Math.max(pad, rect.top - ph - 8);
        if (left < pad) left = pad;
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
    }

    function explainMetric(key, item) {
        if (!item) return null;
        const rows = item.rows || [];
        const first = rows[0] || {};
        const uom = item.uom || 'EA';
        if (key === 'po_qty') {
            const poQty = item.po_qty;
            const net = nVal(first.totvalue) ?? nVal(first.net_price_amount);
            return {
                title: 'PO Quantity',
                desc: 'PO order quantity for this item (OrderQuantity).',
                formula: 'OrderQuantity',
                example: 'Source: Z_QuotationZCostCom',
                steps: [
                    { label: 'PO Item', value: String(item.po_item || '—') },
                    { label: 'Material', value: String(item.material || '—') },
                    { label: 'OrderQuantity', value: `${qty(poQty)} ${uom}` },
                    { label: 'NetPriceAmount', value: net == null ? '—' : String(net) },
                    { label: 'SO lines', value: String(rows.length) },
                ],
                resultLabel: 'PO Quantity',
                resultExpr: `= ${qty(poQty)} ${uom}`,
            };
        }
        if (key === 'bom_qty') {
            const parts = rows.map((r, i) => {
                const rq = nVal(r.reqqty) ?? nVal(r.req_bom_quantity) ?? 0;
                const so = r.salordno || r.sales_order || `SO ${i + 1}`;
                return { label: `ReqBOMQuantity · ${so}`, value: `${qty(rq)} ${uom}` };
            });
            return {
                title: 'Total BOM Requirement',
                desc: 'Sum of ReqBOMQuantity across sales-order lines for this PO item.',
                formula: 'Σ ReqBOMQuantity',
                example: 'Source: Z_QuotationZCostCom',
                steps: [
                    { label: 'PO Item', value: String(item.po_item || '—') },
                    ...parts,
                    { label: 'Lines counted', value: String(rows.length) },
                ],
                resultLabel: 'Total BOM Requirement',
                resultExpr: `= ${qty(item.bom_qty)} ${uom}`,
            };
        }
        if (key === 'qty_var') {
            const label = item.qty_var < 0 ? 'Shortage' : (item.qty_var > 0 ? 'Surplus' : 'Balanced');
            return {
                title: 'Quantity Variance',
                desc: 'PO Quantity minus Total BOM Requirement for this material.',
                formula: 'OrderQuantity − Σ ReqBOMQuantity',
                example: 'Source: Z_QuotationZCostCom',
                steps: [
                    { label: 'PO Quantity (OrderQuantity)', value: `${qty(item.po_qty)} ${uom}` },
                    { label: 'Total BOM Requirement', value: `${qty(item.bom_qty)} ${uom}` },
                    { label: 'Variance % vs BOM', value: `${item.qty_var_pct}%` },
                    { label: 'Coverage', value: label },
                ],
                resultLabel: 'Quantity Variance',
                resultExpr: `= ${qty(item.qty_var)} ${uom} (${label})`,
            };
        }
        if (key === 'po_rate') {
            const poQty = nVal(first.tot_poqty) ?? nVal(first.order_qty) ?? item.po_qty;
            const net = nVal(first.totvalue) ?? nVal(first.net_price_amount);
            const rate = item.po_rate;
            const steps = [
                { label: 'PO Item', value: String(item.po_item || '—') },
                { label: 'OrderQuantity', value: poQty == null ? '—' : String(poQty) },
                { label: 'NetPriceAmount', value: net == null ? '—' : String(net) },
                { label: 'UOM', value: uom },
            ];
            if (poQty && net != null) {
                steps.push({
                    label: 'Formula',
                    value: `NetPriceAmount ${net} ÷ OrderQuantity ${poQty} = ${rate}`,
                });
            }
            return {
                title: 'PO Rate',
                desc: 'Unit PO rate = NetPriceAmount ÷ OrderQuantity.',
                formula: 'NetPriceAmount / OrderQuantity',
                example: 'Source: Z_QuotationZCostCom',
                steps,
                resultLabel: 'PO Rate',
                resultExpr: `= ${money(rate)} / ${uom}`,
            };
        }
        if (key === 'cost_rate') {
            const parts = rows.map((r, i) => {
                const cr = nVal(r.budget_cost_per_gmt) ?? nVal(r.expected_unit_cost) ?? nVal(r.rate);
                const tot = nVal(r.total_inr) ?? nVal(r.budget_cost_per_piece);
                const gross = nVal(r.gross) ?? nVal(r.budgeted_cons);
                const so = r.salordno || r.sales_order || `Line ${i + 1}`;
                let detail = cr == null ? '—' : String(cr);
                if (tot != null && gross != null && gross > 0) {
                    detail = `TOTALINR ${tot} ÷ GROSS ${gross} = ${cr ?? Number((tot / gross).toFixed(4))}`;
                }
                return { label: `Budget rate · ${so}`, value: detail };
            });
            return {
                title: 'Avg. Costing Rate',
                desc: 'Average of TOTALINR ÷ GROSS across costing-linked SO lines.',
                formula: 'AVG(TOTALINR / GROSS)',
                example: 'Source: ZCOSTI / ZCOSTIT / ZCOSTIP / ZCOSTIS',
                steps: [
                    { label: 'PO Item', value: String(item.po_item || '—') },
                    ...parts,
                    { label: 'Lines averaged', value: String(item.costing_rate_n || rows.length) },
                ],
                resultLabel: 'Avg. Costing Rate',
                resultExpr: `= ${money(item.avg_costing_rate)} / ${uom}`,
            };
        }
        return null;
    }

    function showDetailPop(info, anchor) {
        const pop = $('pscFormulaPop');
        if (!info || !pop) return;
        closeFormulaPop();
        formulaAnchor = anchor;
        if (anchor) anchor.classList.add('is-active');
        // Always mount above Exiting modal / overlays
        document.body.appendChild(pop);
        pop.style.zIndex = '1400';

        $('pscFormulaTitle').textContent = info.title;
        $('pscFormulaDesc').textContent = info.desc || '';

        const exprBox = $('pscFormulaExpr');
        if ($('pscFormulaExprLabel')) $('pscFormulaExprLabel').textContent = info.formulaLabel || 'SAP API COLUMN';
        if (info.formula) {
            exprBox.hidden = false;
            $('pscFormulaExprText').textContent = info.formula;
        } else {
            exprBox.hidden = true;
        }

        const stepsBox = $('pscFormulaSteps');
        const list = $('pscFormulaStepsList');
        const result = $('pscFormulaResult');
        if (info.steps && info.steps.length) {
            stepsBox.hidden = false;
            list.innerHTML = info.steps.map((s) =>
                `<li><span class="pcw-formula-dot"></span><span class="pcw-formula-step-label">${esc(s.label)}</span><strong>${esc(s.value)}</strong></li>`
            ).join('');
            result.innerHTML = `<span class="pcw-formula-dot is-solid"></span><span class="pcw-formula-step-label">${esc(info.resultLabel || info.title)}</span><div class="pcw-formula-result-expr">${esc(info.resultExpr || '')}</div>`;
        } else {
            stepsBox.hidden = true;
            list.innerHTML = '';
            result.innerHTML = '';
        }

        const ex = $('pscFormulaExample');
        if (info.example) {
            ex.hidden = false;
            $('pscFormulaExampleText').textContent = info.example;
        } else {
            ex.hidden = true;
        }
        suppressFormulaDocClose = true;
        positionFormulaPop(anchor);
        requestAnimationFrame(() => positionFormulaPop(anchor));
        setTimeout(() => { suppressFormulaDocClose = false; }, 50);
    }

    function openFormulaPop(key, r, anchor) {
        const info = explainFor(key, r) || {
            title: String(key || 'Value').replace(/_/g, ' ').toUpperCase(),
            desc: 'Field value detail',
            formula: String(key || ''),
            example: '',
            steps: [
                { label: 'Field', value: String(key || '—') },
                { label: 'Value', value: formatExplainValue(key, r) },
            ],
            resultLabel: String(key || 'Value'),
            resultExpr: `= ${formatExplainValue(key, r)}`,
        };
        showDetailPop(info, anchor);
    }

    function openMetricPop(key, item, anchor) {
        showDetailPop(explainMetric(key, item), anchor);
    }

    function renderItemTabs(item) {
        const rows = item.rows || [];
        const soBody = $('pscSoBody');
        const soFoot = $('pscSoFoot');
        if (soBody) {
            let totGarment = 0;
            let totBomReq = 0;
            let totCostReq = 0;
            let totQtyVar = 0;
            soBody.innerHTML = rows.map((r, i) => {
                const so = r.salordno || r.sales_order || (Array.isArray(r.sales_orders) ? r.sales_orders[0] : '') || '—';
                const fgMat = String(r.style || r.fg_material || r.Style || '').trim();
                // Garment Qty column ← so_qty (SaleOrderQuantity)
                const garment = nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0;
                const cons = Number(r.consumption || r.budgeted_cons || 0) || 0;
                const waste = Number(r.waste || r.wastage || 0) || 0;
                const bomReq = Number(r.reqqty || r.req_bom_quantity || 0) || 0;
                const costReq = Number(r.budgeted_cons || r.reqqty || 0) || 0;
                const costRate = Number(r.budget_cost_per_gmt || r.expected_unit_cost || r.rate || 0) || 0;
                const poRate = Number(r.porate || r.net_price || item.po_rate || 0) || 0;
                const qVar = Number((Number(r.so_wise_poqty || 0) || bomReq) - bomReq) || (item.po_qty - bomReq);
                const rVar = Number((poRate - costRate).toFixed(4));
                const st = rowStatusDisplay(r);
                totGarment += Number(garment) || 0;
                totBomReq += Number(bomReq) || 0;
                totCostReq += Number(costReq) || 0;
                totQtyVar += Number(qVar) || 0;
                return `<tr data-row-idx="${i}">
                    <td>${i + 1}</td>
                    <td>${cellBtn('salordno', i, `<span class="pwv-po-link">SO-${esc(so)}</span>`)}</td>
                    <td>${cellBtn('style', i, dash(fgMat))}</td>
                    <td>${cellBtn('so_qty', i, qty(garment))}</td>
                    <td>${cellBtn('consumption', i, num(cons, 4))}</td>
                    <td>${cellBtn('waste', i, num(waste, 2))}</td>
                    <td>${cellBtn('reqqty', i, qty(bomReq))}</td>
                    <td>${cellBtn('budgeted_cons', i, qty(costReq))}</td>
                    <td>${cellBtn('budget_cost_per_gmt', i, num(costRate, 2))}</td>
                    <td>${cellBtn('porate', i, num(poRate, 2))}</td>
                    <td>${cellBtn('qty_variance', i, qty(qVar), qVar < 0 ? 'pwv-met-warn' : '')}</td>
                    <td>${cellBtn('rate_variance', i, num(rVar, 2))}</td>
                    <td>${cellBtn('status', i, `<span class="pwv-badge ${st.cls === 'is-ok' ? 'is-valid' : st.cls}">${esc(st.label)}</span>`)}</td>
                </tr>`;
            }).join('') || '<tr class="pwv-empty-row"><td colspan="13">No sales-order lines.</td></tr>';

            if (soFoot) {
                if (rows.length) {
                    soFoot.hidden = false;
                    if ($('pscSoTotGarment')) $('pscSoTotGarment').textContent = qty(totGarment);
                    if ($('pscSoTotBomReq')) $('pscSoTotBomReq').textContent = qty(totBomReq);
                    if ($('pscSoTotCostReq')) $('pscSoTotCostReq').textContent = qty(totCostReq);
                    if ($('pscSoTotQtyVar')) {
                        $('pscSoTotQtyVar').textContent = qty(totQtyVar);
                        $('pscSoTotQtyVar').classList.toggle('pwv-met-warn', totQtyVar < 0);
                    }
                } else {
                    soFoot.hidden = true;
                }
            }
        } else if (soFoot) {
            soFoot.hidden = true;
        }

        const bomBody = $('pscBomBody');
        const bomFoot = $('pscBomFoot');
        if (bomBody) {
            let totFgOrder = 0;
            let totFgBom = 0;
            let totBomReq = 0;
            let totReqCons = 0;
            let totSoWiseQty = 0;
            let totSoWiseVal = 0;
            const totalSoQty = rows.reduce((sum, r) => (
                sum + (Number(r.reqqty || r.req_bom_quantity || 0) || 0)
            ), 0);
            const orderQty = Number(
                item.po_qty
                || rows[0]?.tot_poqty
                || rows[0]?.order_qty
                || rows[0]?.po_qty
                || 0
            ) || 0;
            const poRate = Number(
                item.po_rate
                || rows[0]?.porate
                || rows[0]?.net_price
                || 0
            ) || 0;

            bomBody.innerHTML = rows.map((r, i) => {
                const fgOrder = nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0;
                // FG QTY (BOM) ← FG_HEAD_QTY (avoid SO-qty fallback for piece trims — causes 0.00xx cons)
                let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
                if (fgBom === null || fgBom <= 0) {
                    fgBom = isPieceTrimRow(r) ? 0 : fgOrder;
                }
                const reqBom = Number(r.reqqty || r.req_bom_quantity || 0) || 0;
                const cons = resolveBomConsumption(r, reqBom, fgBom || 0);
                const totalReqWithCons = resolveBomTotalReq(reqBom, fgBom || 0, cons);
                const soWiseQty = resolveBomSoWiseQty(orderQty, reqBom, totalSoQty);
                const soWiseVal = Number((poRate * soWiseQty * (cons > 0 ? cons : 1)).toFixed(2));
                r._total_so_qty = snapQty(totalSoQty, 4);
                r._so_wise_qty = soWiseQty;
                r._so_wise_value = soWiseVal;

                totFgOrder += Number(fgOrder) || 0;
                totFgBom += Number(fgBom) || 0;
                totBomReq += reqBom;
                totReqCons += totalReqWithCons;
                totSoWiseQty += soWiseQty;
                totSoWiseVal += soWiseVal;

                return `<tr data-row-idx="${i}">
                <td data-col-id="sno">${i + 1}</td>
                <td data-col-id="salordno">${cellBtn('salordno', i, esc(r.salordno || r.sales_order || '—'))}</td>
                <td data-col-id="material">${cellBtn('material', i, dash(r.material || item.material))}</td>
                <td data-col-id="fg_order_qty">${cellBtn('fg_order_qty', i, qty(fgOrder))}</td>
                <td data-col-id="fg_qty_bom">${cellBtn('fg_qty_bom', i, qty(fgBom))}</td>
                <td data-col-id="required_qty_bom">${cellBtn('required_qty_bom', i, qty(reqBom))}</td>
                <td data-col-id="consumption">${cellBtn('consumption', i, num(cons, 4))}</td>
                <td data-col-id="total_req_with_cons">${cellBtn('total_req_with_cons', i, qty(totalReqWithCons))}</td>
                <td data-col-id="total_so_qty">${cellBtn('total_so_qty', i, qty(totalSoQty))}</td>
                <td data-col-id="so_wise_qty">${cellBtn('so_wise_qty', i, qty(soWiseQty))}</td>
                <td data-col-id="so_wise_value">${cellBtn('so_wise_value', i, money(soWiseVal))}</td>
                <td data-col-id="waste">${cellBtn('waste', i, num(r.waste || r.wastage, 2))}</td>
                <td data-col-id="ouom">${cellBtn('ouom', i, dash(r.ouom || r.buom || item.uom))}</td>
            </tr>`;
            }).join('') || '<tr class="pwv-empty-row"><td colspan="13">No BOM details.</td></tr>';
            if (bomFoot) {
                bomFoot.hidden = !rows.length;
                if ($('pscBomTotFgOrder')) $('pscBomTotFgOrder').textContent = rows.length ? qty(totFgOrder) : '—';
                if ($('pscBomTotFgBom')) $('pscBomTotFgBom').textContent = rows.length ? qty(totFgBom) : '—';
                if ($('pscBomTotReq')) $('pscBomTotReq').textContent = rows.length ? qty(totBomReq) : '—';
                if ($('pscBomTotReqCons')) $('pscBomTotReqCons').textContent = rows.length ? qty(totReqCons) : '—';
                if ($('pscBomTotSoQty')) $('pscBomTotSoQty').textContent = rows.length ? qty(totalSoQty) : '—';
                if ($('pscBomTotSoWiseQty')) $('pscBomTotSoWiseQty').textContent = rows.length ? qty(totSoWiseQty) : '—';
                if ($('pscBomTotSoWiseVal')) $('pscBomTotSoWiseVal').textContent = rows.length ? money(totSoWiseVal) : '—';
            }
            bomColUi.tagTable();
        } else if (bomFoot) {
            bomFoot.hidden = true;
        }

        const costBody = $('pscCostBody');
        const costFoot = $('pscCostFoot');
        if (costBody) {
            let totCons = 0;
            let totActual = 0;
            costBody.innerHTML = rows.map((r, i) => {
                const budgetCons = positiveNum(r.gross) ?? positiveNum(r.net)
                    ?? (Number(r.budgeted_cons || 0) || 0);
                const actual = actualCostInr(r) ?? nVal(r.actual_cost) ?? 0;
                const poDesc = String(
                    r.mat_desc || r.material_desc || r.description || item?.name || ''
                ).trim();
                let costMaktx = String(r.maktx || r.cost_description || '').trim();
                // Hide fake matrix when Costing Matrix was filled with PO MaterialDesc
                if (costingMatrixIsPoDescCopy(r)) costMaktx = '';
                const mapKey = costingMapKey(poDesc, costMaktx, r);
                // Budget Rate in this tab = PURP (same as Budget Per.Price), not TOTALINR÷GROSS
                const budgetRate = budgetPerPriceDisplay(r)
                    ?? nVal(r.budget_cost_per_gmt) ?? nVal(r.expected_unit_cost);
                totCons += Number(budgetCons) || 0;
                totActual += Number(actual) || 0;
                return `<tr data-row-idx="${i}">
                <td data-col-id="sno">${i + 1}</td>
                <td data-col-id="quotation">${cellBtn('costing_quotation_no', i, dash(r.costing_quotation_no || r.quotation || r.vbeln))}</td>
                <td data-col-id="section">${cellBtn('zsection', i, dash(r.zsection || r.cost_section))}</td>
                <td data-col-id="po_mat_desc" title="${esc(poDesc)}">${cellBtn('mat_desc', i, dash(poDesc))}</td>
                <td data-col-id="mapped_by"><span class="psc-map-key">${esc(mapKey || '—')}</span></td>
                <td data-col-id="costing_matrix" title="${esc(costMaktx)}">${cellBtn('maktx', i, dash(costMaktx))}</td>
                <td class="num" data-col-id="budget_cons">${cellBtn('budgeted_cons', i, num(budgetCons, 4))}</td>
                <td class="num" data-col-id="budget_rate">${cellBtn('budget_per_price', i, budgetRate != null ? fmtStep(budgetRate, 4) : '—')}</td>
                <td class="num" data-col-id="actual_cost">${cellBtn('actual_cost', i, num(actual, 4))}</td>
                <td class="num" data-col-id="variance_pct">${cellBtn('variance_pct', i, num(r.variance_pct, 2), Number(r.variance_pct) < 0 ? 'pwv-met-warn' : '')}</td>
            </tr>`;
            }).join('') || '<tr class="pwv-empty-row"><td colspan="10">No costing details.</td></tr>';
            if (costFoot) {
                costFoot.hidden = !rows.length;
                if ($('pscCostTotCons')) $('pscCostTotCons').textContent = rows.length ? num(totCons, 4) : '—';
                if ($('pscCostTotActual')) $('pscCostTotActual').textContent = rows.length ? num(totActual, 2) : '—';
            }
            costColUi.tagTable();
        } else if (costFoot) {
            costFoot.hidden = true;
        }

        renderExitingDataTab(item, rows);
    }

    /** Shared qty/value fields for Exiting Data row + footer totals. */
    function computeExitingRowMetrics(r, item, list) {
        const peers = Array.isArray(list) ? list : [r];
        const totalSoQty = peers.reduce((sum, row) => (
            sum + (Number(row.reqqty || row.req_bom_quantity || 0) || 0)
        ), 0);
        const orderQty = Number(
            item?.po_qty
            || r.tot_poqty
            || r.order_qty
            || r.po_qty
            || peers[0]?.tot_poqty
            || peers[0]?.order_qty
            || peers[0]?.po_qty
            || 0
        ) || 0;
        const itemPoRate = Number(
            item?.po_rate
            || r.porate
            || r.net_price
            || peers[0]?.porate
            || peers[0]?.net_price
            || 0
        ) || 0;
        const fgMat = String(r.style || r.fg_material || r.Style || '').trim();
        const fgMatDesc = String(
            r.styleDec || r.StyleDec || r.fg_material_desc || r.style_description || ''
        ).trim() || fgMat;
        const fgQty = nVal(r.so_qty) ?? nVal(r.prwise_so_qty) ?? nVal(r.sale_order_quantity) ?? 0;
        let fgBom = nVal(r.fg_head_qty) ?? nVal(r.FG_HEAD_QTY) ?? nVal(r.fg_qty_bom);
        if (fgBom === null || fgBom <= 0) {
            fgBom = isPieceTrimRow(r) ? 0 : fgQty;
        }
        const poMat = String(r.material || item?.material || '').trim();
        const poDesc = String(r.mat_desc || r.material_desc || r.description || item?.name || '').trim();
        const poGroup = String(r.matgroup || r.material_group || '').trim();
        const reqBom = Number(r.reqqty || r.req_bom_quantity || 0) || 0;
        const cons = resolveBomConsumption(r, reqBom, fgBom || 0);
        const totalReq = resolveBomTotalReq(reqBom, fgBom || 0, cons);
        const poQty = Number(r.tot_poqty || r.po_qty || r.order_qty || orderQty || 0) || 0;
        const itemPeers = peers.filter((row) => String(row.material || '') === poMat
            || String(row.poitem || row.po_item || '') === String(r.poitem || r.po_item || ''));
        const peerList = itemPeers.length ? itemPeers : peers;
        const peerSoQty = snapQty(peerList.reduce((sum, row) => (
            sum + (Number(row.reqqty || row.req_bom_quantity || 0) || 0)
        ), 0), 4);
        const soWiseQty = resolveBomSoWiseQty(orderQty || poQty, reqBom, peerSoQty);
        const uom = String(r.ouom || r.unit || item?.uom || '').trim();
        const perRate = nVal(r.porate) ?? nVal(r.net_price) ?? itemPoRate;
        const poCurr = String(r.po_currency || r.currency || 'INR').trim() || 'INR';
        const budgetCons = positiveNum(r.gross) ?? positiveNum(r.net) ?? positiveNum(r.budgeted_cons);
        const budgetPerPrice = budgetPerPriceDisplay(r);
        const budgetCurr = budgetCurrencyDisplay(r);
        const costDesc = String(r.cost_description || r.maktx || r.budget_material_description || '').trim();
        const budgetConvRt = budgetConvRtDisplay(r);
        const budgetTotalInr = budgetCostPerGarmentDisplay(r);
        const unitConv = unitConvDisplay(r);
        // Total Value = SAP NetPriceAmount (same as PO PDF Amount)
        const lineNet = nVal(r.totvalue) ?? nVal(r.net_value) ?? nVal(r.net_price_amount)
            ?? nVal(r.so_wise_po_val);
        const totValue = (lineNet !== null && lineNet > 0)
            ? Number(lineNet.toFixed(2))
            : Number((Number(perRate || 0) * Number(orderQty || poQty || 0)).toFixed(2));
        // SO Wise PO Value = share of PDF line net by Req (sums to NetPriceAmount)
        const soWiseVal = peerSoQty > 0
            ? Number((totValue * (Number(reqBom) || 0) / peerSoQty).toFixed(2))
            : 0;
        const costingRate = costingRateDisplay(r);
        const buom = sanitizeUom(r.buom || r.quoted_uom || uom) || sanitizeUom(uom) || '';
        const actual = actualCostInr(r) ?? nVal(r.actual_cost) ?? nVal(r.po_unit_cost);
        // E.curr (zCOST CONVR) — missing / 0 means no conversion
        const eCurr = Number(budgetConvRt) > 0 ? Number(budgetConvRt) : 1;
        const rateFromValue = poQty > 0 ? totValue / poQty : (Number(perRate) || 0);
        const rateDiv = inrRateDivisor(r);
        const poRateInr = Number(((rateFromValue / rateDiv) * eCurr).toFixed(4));
        const actualInr = actual != null ? Number((Number(actual) * eCurr).toFixed(4)) : null;
        const saleOrder = String(
            r.salordno || r.sales_order || (Array.isArray(r.sales_orders) ? r.sales_orders[0] : '') || ''
        ).trim();
        const quotation = String(
            r.quotation
            || (Array.isArray(r.quotations) ? r.quotations[0] : '')
            || r.customer_quotation
            || ''
        ).trim();
        const quoteItem = String(
            r.costing_item_no || r.quotation_item || r.posnr || r.QuotationItem || '000010'
        ).trim();
        const matKey = `${String(r.poitem || r.po_item || '').replace(/\D/g, '')}|${poMat}`;
        const poNumber = String(
            r.pono || r.purchase_order || r.po_number
            || validatePayload?.header?.purchase_order
            || activePo || ''
        ).trim();
        const poDateRaw = r.po_date || r.date
            || validatePayload?.header?.po_date
            || validatePayload?.header?.date
            || '';
        const poItem = String(r.poitem || r.po_item || r.item || item?.po_item || '')
            .replace(/\D/g, '')
            .replace(/^0+/, '') || String(r.poitem || r.po_item || r.item || '').trim();
        const out = {
            poNumber, poDate: poDateRaw, poItem,
            fgMat, fgMatDesc, fgQty, fgBom, poMat, poDesc, poGroup, reqBom, cons, totalReq, poQty,
            peerSoQty: peerSoQty || totalSoQty, soWiseQty, soWiseVal, totValue,
            uom, perRate, poCurr,
            budgetCons, budgetPerPrice, budgetCurr, costDesc, budgetConvRt, budgetTotalInr, unitConv,
            costingRate, buom, poRate: perRate, actual, saleOrder, quotation, quoteItem, matKey,
            eCurr, rateFromValue, poRateInr, actualInr,
            poValue: soWiseVal,
            budgetTotal: (budgetTotalInr != null && Number.isFinite(Number(budgetTotalInr)))
                ? Number((Number(budgetTotalInr) * (Number(totalReq) || 0)).toFixed(2)) : null,
            actualTotal: actualInr != null ? Number((actualInr * (Number(soWiseQty) || 0)).toFixed(2)) : null,
        };
        out.isMapping = rowStatusDisplay(r).key === 'mapping';
        // Mapping Required: no zCOST line is linked, so every costing-derived value is 0
        if (out.isMapping) {
            out.budgetCons = 0;
            out.budgetPerPrice = 0;
            out.budgetConvRt = 0;
            out.budgetTotalInr = 0;
            out.poRateInr = 0;
            out.actualInr = 0;
            out.budgetTotal = 0;
            out.actualTotal = 0;
        }
        return out;
    }

    function exitingFooterTotals(rows, item, list) {
        const totals = {
            fgQty: 0, fgBom: 0, compReq: 0, cons: 0, consN: 0,
            totalReq: 0, poQty: 0, soQty: 0, soWiseQty: 0, soWiseVal: 0, totValue: 0,
            perRate: 0, perRateN: 0,
            budgetCons: 0, budgetConsN: 0,
            budgetPerPrice: 0, budgetPerPriceN: 0,
            budgetConvRt: 0, budgetConvRtN: 0,
            budgetTotalInr: 0, budgetTotalInrN: 0,
            unitConv: 0, unitConvN: 0,
            costingRate: 0, costingRateN: 0,
            poRate: 0, poRateN: 0,
            actual: 0, actualN: 0,
            poRateInr: 0, poRateInrN: 0,
            actualInr: 0, actualInrN: 0,
            budgetTotal: 0, budgetTotalN: 0, actualTotal: 0, actualTotalN: 0,
            rowCount: 0,
        };
        const poSeen = new Map();
        const soSeen = new Map();
        const addOpt = (key, nKey, v) => {
            if (v == null || v === '') return;
            const n = Number(v);
            if (!Number.isFinite(n)) return;
            totals[key] += n;
            totals[nKey] += 1;
        };
        (rows || []).forEach((r) => {
            const m = computeExitingRowMetrics(r, item, list);
            totals.rowCount += 1;
            totals.fgQty += Number(m.fgQty) || 0;
            totals.fgBom += Number(m.fgBom) || 0;
            totals.compReq += Number(m.reqBom) || 0;
            totals.totalReq += Number(m.totalReq) || 0;
            totals.soWiseQty += Number(m.soWiseQty) || 0;
            totals.soWiseVal += Number(m.soWiseVal) || 0;
            totals.totValue += Number(m.totValue) || 0;
            addOpt('cons', 'consN', m.cons);
            addOpt('perRate', 'perRateN', m.perRate);
            if (m.isMapping) { totals.rowCount += 0; }
            addOpt('budgetCons', 'budgetConsN', m.isMapping ? null : m.budgetCons);
            addOpt('budgetPerPrice', 'budgetPerPriceN', m.isMapping ? null : m.budgetPerPrice);
            addOpt('budgetConvRt', 'budgetConvRtN', m.isMapping ? null : m.budgetConvRt);
            addOpt('budgetTotalInr', 'budgetTotalInrN', m.isMapping ? null : m.budgetTotalInr);
            addOpt('unitConv', 'unitConvN', m.unitConv);
            addOpt('costingRate', 'costingRateN', m.costingRate);
            addOpt('poRate', 'poRateN', m.poRate);
            addOpt('actual', 'actualN', m.actual);
            addOpt('poRateInr', 'poRateInrN', m.isMapping ? null : m.poRateInr);
            addOpt('actualInr', 'actualInrN', m.isMapping ? null : m.actualInr);
            addOpt('budgetTotal', 'budgetTotalN', m.isMapping ? null : m.budgetTotal);
            addOpt('actualTotal', 'actualTotalN', m.isMapping ? null : m.actualTotal);
            // PO QTY / Total SO QTY repeat per SO line — count once per PO material
            if (!poSeen.has(m.matKey)) {
                poSeen.set(m.matKey, Number(m.poQty) || 0);
                soSeen.set(m.matKey, Number(m.peerSoQty) || 0);
            }
        });
        poSeen.forEach((v) => { totals.poQty += v; });
        soSeen.forEach((v) => { totals.soQty += v; });
        return totals;
    }

    /** Fixed 2 decimals, rounded half-up: 5.2565 → 5.26. Underlying value is unchanged. */
    function fix2(n) {
        const x = Number(n);
        if (!Number.isFinite(x)) return '—';
        const cut = Math.round((Math.abs(x) + 1e-9) * 100) / 100 * (x < 0 ? -1 : 1);
        return cut.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function footNumOrDash(has, value, dig = 4) {
        return has ? num(value, dig) : '—';
    }

    /** Full footer (35 cols) so totals stay visible when scrolled right. */
    function exitingFooterHtml(totals) {
        const v = {
            so_qty: qty(totals.fgQty),
            fg_qty_bom: qty(totals.fgBom),
            required_qty_bom: qty(totals.compReq),
            consumption: footNumOrDash(totals.consN, totals.cons, 4),
            total_req_with_cons: qty(totals.totalReq),
            tot_poqty: qty(totals.poQty),
            total_so_qty: qty(totals.soQty),
            so_wise_qty: qty(totals.soWiseQty),
            so_wise_value: money(totals.soWiseVal),
            per_rate: footNumOrDash(totals.perRateN, totals.perRate, 4),
            totvalue: money(totals.totValue),
            budgeted_cons: footNumOrDash(totals.budgetConsN, totals.budgetCons, 4),
            budget_per_price: footNumOrDash(totals.budgetPerPriceN, totals.budgetPerPrice, 4),
            budget_conv_rt: footNumOrDash(totals.budgetConvRtN, totals.budgetConvRt, 4),
            budget_cost_per_gmt: totals.budgetTotalInrN ? fix2(totals.budgetTotalInr) : '—',
            conv: footNumOrDash(totals.unitConvN, totals.unitConv, 4),
            porate: footNumOrDash(totals.poRateN, totals.poRate, 4),
            actual_cost: totals.actualN ? fix2(totals.actual) : '—',
            porate_inr: totals.poRateInrN ? fix2(totals.poRateInr) : '—',
            actual_cost_inr: totals.actualInrN ? fix2(totals.actualInr) : '—',
            po_value: money(totals.soWiseVal),
            budget_total: totals.budgetTotalN ? money(totals.budgetTotal) : '—',
            actual_total: totals.actualTotalN ? money(totals.actualTotal) : '—',
        };
        // Cells carry data-col-id so column order / hiding never depends on position
        const cells = EXITING_COLS.slice(1).map((c) => (
            `<th class="${c.numeric ? 'num' : ''}" data-col-id="${c.id}">${v[c.id] ?? ''}</th>`
        )).join('');
        return `<tr class="pwv-table-foot">
            <th class="psc-ex-foot-label" data-col-id="pono">Total (${totals.rowCount})</th>${cells}
        </tr>`;
    }

    function fillExitingFooter(footEl, rows, item, list) {
        if (!footEl) return;
        if (!rows.length) {
            footEl.hidden = true;
            footEl.innerHTML = '';
            return;
        }
        const totals = exitingFooterTotals(rows, item, list);
        footEl.hidden = false;
        footEl.removeAttribute('hidden');
        footEl.innerHTML = exitingFooterHtml(totals);
        const table = footEl.closest('table');
        if (table) tagExitingTableColumns(table);
    }

    /** PO additional charges for classic Exiting summary (Other / MOQ / Freight / Screen / Bank / tax). */
    function exitingChargesForSummary() {
        const s = chargesSummary || validatePayload?.summary || {};
        const c = (s.charges && typeof s.charges === 'object') ? s.charges : emptyCharges();
        return {
            other: Number(c.other) || 0,
            moq: Number(c.moq) || 0,
            freight: Number(c.freight) || 0,
            screen: Number(c.screen) || 0,
            bank: Number(c.bank) || 0,
            sgst: Number(c.sgst) || 0,
            cgst: Number(c.cgst) || 0,
            igst: Number(c.igst) || 0,
        };
    }

    function exitingChargeMoneyCell(amount) {
        const n = Number(amount) || 0;
        if (Math.abs(n) < 0.0001) return '';
        return money(n);
    }

    // Charge rows under SUB-TOTAL stay collapsed until the SUB-TOTAL accordion is opened (kept across re-renders)
    let exitingChargesOpen = false;

    document.addEventListener('click', (e) => {
        const btn = e.target.closest && e.target.closest('.psc-ex-sum-toggle');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        exitingChargesOpen = !exitingChargesOpen;
        const table = btn.closest('table');
        if (!table) return;
        table.querySelectorAll('tr.psc-ex-sum-row.is-charge').forEach((tr) => { tr.hidden = !exitingChargesOpen; });
        table.querySelectorAll('tr.psc-ex-sum-row.is-subtotal').forEach((tr) => tr.classList.toggle('is-open', exitingChargesOpen));
        table.querySelectorAll('.psc-ex-sum-toggle').forEach((b) => b.setAttribute('aria-expanded', String(exitingChargesOpen)));
    });

    /** Classic TEMPFIN top block: SUB-TOTAL → charges → TOTAL (then data rows). */
    function buildExitingSummaryBlockHtml(totals) {
        if (!totals || !totals.rowCount) return '';
        const ch = exitingChargesForSummary();
        const s = chargesSummary || validatePayload?.summary || {};
        const docSub = Number(s.document_sub_total ?? s.sub_total ?? 0) || 0;
        const subVal = docSub > 0 ? docSub : Number(totals.totValue || 0);
        const nonTax = ch.other + ch.moq + ch.freight + ch.screen + ch.bank;
        const tax = ch.sgst + ch.cgst + ch.igst;
        const grandFromApi = Number(s.grand_total ?? 0) || 0;
        const grandVal = grandFromApi > 0
            ? grandFromApi
            : round2(subVal + nonTax + tax);

        // Label sits in the PO Number column; every other cell is placed by column id
        const rowTds = (v) => EXITING_COLS.slice(1).map((c) => (
            `<td class="${c.numeric ? 'num' : ''}" data-col-id="${c.id}">${v[c.id] ?? ''}</td>`
        )).join('');
        const sumCells = (opts = {}) => {
            const withNums = opts.withNums !== false;
            // Sub-Total: only SO Wise PO Value + Total Value; other cols blank
            const valuesOnly = !!opts.valuesOnly;
            const showNums = withNums && !valuesOnly;
            const valueOverride = opts.valueOverride;
            const subOverride = opts.subOverride;
            const baseVal = subOverride != null ? subOverride : subVal;
            const soWiseValTxt = valueOverride != null
                ? money(valueOverride)
                : ((withNums || valuesOnly) ? money(baseVal) : '');
            const totValTxt = (withNums || valuesOnly)
                ? money(valueOverride != null ? valueOverride : baseVal)
                : '';
            const g = (has, value) => (showNums ? footNumOrDash(has, value, 4) : '');
            return rowTds({
                so_qty: showNums ? qty(totals.fgQty) : '',
                fg_qty_bom: showNums ? qty(totals.fgBom) : '',
                required_qty_bom: showNums ? qty(totals.compReq) : '',
                consumption: g(totals.consN, totals.cons),
                total_req_with_cons: showNums ? qty(totals.totalReq) : '',
                tot_poqty: showNums ? qty(totals.poQty) : '',
                total_so_qty: showNums ? qty(totals.soQty) : '',
                so_wise_qty: showNums ? qty(totals.soWiseQty) : '',
                so_wise_value: soWiseValTxt,
                per_rate: g(totals.perRateN, totals.perRate),
                totvalue: totValTxt,
                budgeted_cons: g(totals.budgetConsN, totals.budgetCons),
                budget_per_price: g(totals.budgetPerPriceN, totals.budgetPerPrice),
                budget_conv_rt: g(totals.budgetConvRtN, totals.budgetConvRt),
                budget_cost_per_gmt: showNums ? (totals.budgetTotalInrN ? fix2(totals.budgetTotalInr) : '—') : '',
                conv: g(totals.unitConvN, totals.unitConv),
                porate: g(totals.poRateN, totals.poRate),
                actual_cost: showNums ? (totals.actualN ? fix2(totals.actual) : '—') : '',
                porate_inr: showNums ? (totals.poRateInrN ? fix2(totals.poRateInr) : '—') : '',
                actual_cost_inr: showNums ? (totals.actualInrN ? fix2(totals.actualInr) : '—') : '',
                po_value: soWiseValTxt,
                budget_total: showNums ? (totals.budgetTotalN ? money(totals.budgetTotal) : '—') : '',
                actual_total: showNums ? (totals.actualTotalN ? money(totals.actualTotal) : '—') : '',
            });
        };

        const chargeRowHtml = (label, amount) => {
            const amt = Number(amount) || 0;
            const valCell = exitingChargeMoneyCell(amt);
            return `<tr class="psc-ex-sum-row is-charge"${exitingChargesOpen ? '' : ' hidden'}>
                <th class="psc-ex-sum-label" data-col-id="pono">${esc(label)}</th>
                ${rowTds({ so_wise_value: valCell, totvalue: valCell })}
            </tr>`;
        };

        return `
            <tr class="psc-ex-sum-row is-subtotal${exitingChargesOpen ? ' is-open' : ''}">
                <th class="psc-ex-sum-label" data-col-id="pono"><button type="button" class="psc-ex-sum-toggle" aria-expanded="${exitingChargesOpen}" title="Show / hide charges"><span class="psc-ex-sum-toggle-chev" aria-hidden="true">▸</span>SUB-TOTAL</button></th>
                ${sumCells({ valuesOnly: true, subOverride: subVal })}
            </tr>
            ${chargeRowHtml('Other Charges', ch.other)}
            ${chargeRowHtml('MOQ Charges', ch.moq)}
            ${chargeRowHtml('Freight Charges', ch.freight)}
            ${chargeRowHtml('Screen Charges', ch.screen)}
            ${chargeRowHtml('Bank Charges', ch.bank)}
            ${chargeRowHtml('SGST', ch.sgst)}
            ${chargeRowHtml('CGST', ch.cgst)}
            ${chargeRowHtml('IGST', ch.igst)}
            <tr class="psc-ex-sum-row is-total">
                <th class="psc-ex-sum-label" data-col-id="pono">TOTAL</th>
                ${sumCells({ withNums: true, valueOverride: grandVal })}
            </tr>`;
    }

    /**
     * @param {{ includeSummary?: boolean }} [opts]
     * Sale Order Wise Validation tab → data rows only (no SUB-TOTAL / charges block).
     * Exiting view modal → includeSummary true.
     */
    function buildExitingBodyHtml(rows, item, list, opts = {}) {
        const listRows = Array.isArray(rows) ? rows : [];
        if (!listRows.length) {
            return '<tr class="pwv-empty-row"><td colspan="34">No exiting view data for this PO item.</td></tr>';
        }
        const data = listRows.map((r, i) => buildExitingRowHtml(r, i, item, list)).join('');
        if (!opts.includeSummary) return data;
        const totals = exitingFooterTotals(listRows, item, list);
        return buildExitingSummaryBlockHtml(totals) + data;
    }

    function buildExitingRowHtml(r, i, item, list) {
        const m = computeExitingRowMetrics(r, item, list);
        r._total_so_qty = m.peerSoQty;
        r._so_wise_qty = m.soWiseQty;
        r._so_wise_value = m.soWiseVal;
        r._total_req = m.totalReq;
        r._so_wise_qty_v = m.soWiseQty;
        r._budget_gmt_v = m.budgetTotalInr;
        r._actual_inr_v = m.actualInr;
        r._budget_total = m.budgetTotal;
        r._actual_total = m.actualTotal;
        r._costing_rate = m.costingRate;
        const st = rowStatusDisplay(r);
        const statusBadgeCls = st.key === 'ok'
            ? 'is-valid'
            : (st.key === 'mapping' ? 'is-mapping-warn' : 'is-fail');
        const toneCls = st.key === 'ok'
            ? 'is-tone-ok'
            : (st.key === 'mapping' ? 'is-tone-mapping' : 'is-tone-review');

        const cells = {
            pono: `<td data-col-id="pono">${cellBtn('pono', i, dash(m.poNumber))}</td>`,
            po_date: `<td data-col-id="po_date">${cellBtn('po_date', i, dash(fmtDate(m.poDate) || m.poDate))}</td>`,
            poitem: `<td data-col-id="poitem">${cellBtn('poitem', i, dash(m.poItem))}</td>`,
            salordno: `<td data-col-id="salordno">${cellBtn('salordno', i, dash(m.saleOrder))}</td>`,
            quotation: `<td data-col-id="quotation">${quotationLinkHtml(m.quotation, m.quoteItem)}</td>`,
            style: `<td data-col-id="style">${cellBtn('style', i, dash(m.fgMat))}</td>`,
            fg_material_desc: `<td data-col-id="fg_material_desc">${cellBtn('fg_material_desc', i, dash(m.fgMatDesc))}</td>`,
            so_qty: `<td class="num" data-col-id="so_qty">${cellBtn('so_qty', i, qty(m.fgQty))}</td>`,
            fg_qty_bom: `<td class="num" data-col-id="fg_qty_bom">${cellBtn('fg_qty_bom', i, qty(m.fgBom))}</td>`,
            material: `<td data-col-id="material">${cellBtn('material', i, dash(m.poMat))}</td>`,
            mat_desc: `<td data-col-id="mat_desc">${cellBtn('mat_desc', i, dash(m.poDesc))}</td>`,
            matgroup: `<td data-col-id="matgroup">${cellBtn('matgroup', i, dash(m.poGroup))}</td>`,
            required_qty_bom: `<td class="num" data-col-id="required_qty_bom">${cellBtn('required_qty_bom', i, qty(m.reqBom))}</td>`,
            consumption: `<td class="num" data-col-id="consumption">${cellBtn('consumption', i, num(m.cons, 4))}</td>`,
            total_req_with_cons: `<td class="num" data-col-id="total_req_with_cons">${cellBtn('total_req_with_cons', i, qty(m.totalReq))}</td>`,
            tot_poqty: `<td class="num" data-col-id="tot_poqty">${cellBtn('tot_poqty', i, qty(m.poQty))}</td>`,
            total_so_qty: `<td class="num" data-col-id="total_so_qty">${cellBtn('total_so_qty', i, qty(m.peerSoQty))}</td>`,
            so_wise_qty: `<td class="num" data-col-id="so_wise_qty">${cellBtn('so_wise_qty', i, qty(m.soWiseQty))}</td>`,
            so_wise_value: `<td class="num" data-col-id="so_wise_value">${cellBtn('so_wise_value', i, money(m.soWiseVal))}</td>`,
            ouom: `<td data-col-id="ouom">${cellBtn('ouom', i, dash(m.uom))}</td>`,
            per_rate: `<td class="num" data-col-id="per_rate">${cellBtn('porate', i, num(m.perRate, 4))}</td>`,
            totvalue: `<td class="num" data-col-id="totvalue">${cellBtn('totvalue', i, money(m.totValue))}</td>`,
            po_currency: `<td data-col-id="po_currency">${cellBtn('po_currency', i, dash(m.poCurr))}</td>`,
            cost_description: `<td data-col-id="cost_description">${cellBtn('cost_description', i, dash(m.costDesc))}</td>`,
            budgeted_cons: `<td class="num" data-col-id="budgeted_cons">${cellBtn('budgeted_cons', i, m.budgetCons != null ? num(m.budgetCons, 4) : '—')}</td>`,
            budget_per_price: `<td class="num" data-col-id="budget_per_price">${cellBtn('budget_per_price', i, m.budgetPerPrice != null ? fmtStep(m.budgetPerPrice, 4) : '—')}</td>`,
            budget_currency: `<td data-col-id="budget_currency">${cellBtn('budget_currency', i, dash(m.budgetCurr))}</td>`,
            budget_conv_rt: `<td class="num" data-col-id="budget_conv_rt">${cellBtn('budget_conv_rt', i, m.budgetConvRt != null ? fmtStep(m.budgetConvRt, 4) : '—')}</td>`,
            budget_cost_per_gmt: `<td class="num ${toneCls}" data-col-id="budget_cost_per_gmt">${cellBtn('budget_cost_per_gmt', i, m.budgetTotalInr != null ? fix2(m.budgetTotalInr) : '—')}</td>`,
            conv: `<td class="num" data-col-id="conv">${cellBtn('conv', i, fmtStep(m.unitConv, 4))}</td>`,
            buom: `<td data-col-id="buom">${cellBtn('buom', i, dash(m.buom))}</td>`,
            porate: `<td class="num ${toneCls}" data-col-id="porate">${cellBtn('porate', i, num(m.poRate, 4))}</td>`,
            actual_cost: `<td class="num ${toneCls}" data-col-id="actual_cost">${cellBtn('actual_cost', i, m.actual != null ? fix2(m.actual) : '—')}</td>`,
            porate_inr: `<td class="num ${toneCls}" data-col-id="porate_inr">${cellBtn('porate_inr', i, fix2(m.poRateInr))}</td>`,
            actual_cost_inr: `<td class="num ${toneCls}" data-col-id="actual_cost_inr">${cellBtn('actual_cost_inr', i, m.actualInr != null ? fix2(m.actualInr) : '—')}</td>`,
            po_value: `<td class="num" data-col-id="po_value">${cellBtn('po_value', i, money(m.poValue))}</td>`,
            budget_total: `<td class="num" data-col-id="budget_total">${cellBtn('budget_total', i, m.budgetTotal != null ? money(m.budgetTotal) : '—')}</td>`,
            actual_total: `<td class="num ${toneCls}" data-col-id="actual_total">${cellBtn('actual_total', i, m.actualTotal != null ? money(m.actualTotal) : '—')}</td>`,
            status: `<td class="psc-exiting-status" data-col-id="status">${cellBtn('status', i, `<span class="pwv-badge ${statusBadgeCls}">${esc(st.label)}</span>`)}</td>`,
        };
        const ordered = getExitingOrderedCols().map((c) => cells[c.id] || '').join('');
        return `<tr data-row-idx="${i}" class="psc-exiting-row ${toneCls}">${ordered}</tr>`;
    }

    function renderExitingDataTab(item, rows) {
        const body = $('pscExitingBody');
        if (!body) return;
        const list = Array.isArray(rows) ? rows : [];
        // Tab: hide SUB-TOTAL / charges / TOTAL block — keep data rows + footer only
        const tabHead = $('pscExitingHead');
        if (tabHead && !tabHead.querySelector('.psc-ex-head-group')) {
            const prevFilters = Object.create(null);
            tabHead.querySelectorAll('.psc-exiting-filter-input').forEach((input) => {
                const id = input.getAttribute('data-col-id');
                if (id) prevFilters[id] = input.value;
            });
            tabHead.innerHTML = buildExitingHeadHtml();
            tabHead.querySelectorAll('.psc-exiting-filter-input').forEach((input) => {
                const id = input.getAttribute('data-col-id');
                if (id && prevFilters[id] != null) input.value = prevFilters[id];
            });
        }
        body.innerHTML = buildExitingBodyHtml(list, item, list, { includeSummary: false });
        fillExitingFooter($('pscExitingFoot'), list, item, list);
        tagExitingTableColumns($('pscExitingTable'));
        if ($('pscExitingModal') && !$('pscExitingModal').hidden) {
            syncExitingModalTable();
        }
    }

    function fillCoveragePair(barPoId, barBomId, labelPoId, labelBomId, boxId, textId, item) {
        const poQty = item ? item.po_qty : 0;
        const bomQty = item ? item.bom_qty : 0;
        const max = Math.max(poQty, bomQty, 1);
        if ($(barPoId)) $(barPoId).style.width = `${Math.min(100, (poQty / max) * 100)}%`;
        if ($(barBomId)) $(barBomId).style.width = `${Math.min(100, (bomQty / max) * 100)}%`;
        if ($(labelPoId)) $(labelPoId).textContent = qty(poQty);
        if ($(labelBomId)) $(labelBomId).textContent = qty(bomQty);
        const box = $(boxId);
        if (!box) return;
        if (!item || !Number.isFinite(item.qty_var) || item.qty_var === 0) {
            box.hidden = true;
            return;
        }
        if (item.qty_var < 0) {
            box.hidden = false;
            box.classList.remove('is-surplus');
            box.classList.add('is-shortage');
            if (box.querySelector('strong')) box.querySelector('strong').textContent = 'Shortage';
            if ($(textId)) {
                $(textId).textContent = `${qty(Math.abs(item.qty_var))} ${item.uom} (${Math.abs(item.qty_var_pct)}%)`;
            }
        } else {
            box.hidden = false;
            box.classList.remove('is-shortage');
            box.classList.add('is-surplus');
            if (box.querySelector('strong')) box.querySelector('strong').textContent = 'Surplus';
            if ($(textId)) {
                $(textId).textContent = `${qty(item.qty_var)} ${item.uom} (${item.qty_var_pct}%)`;
            }
        }
    }

    function renderCoverage(item) {
        fillCoveragePair('pscBarPo', 'pscBarBom', 'pscBarPoLabel', 'pscBarBomLabel', 'pscShortageBox', 'pscShortageText', item);
        renderValidationSummary(item);
    }

    function destroySummaryCharts() {
        Object.keys(summaryCharts).forEach((k) => {
            if (summaryCharts[k]) {
                try { summaryCharts[k].destroy(); } catch (_) { /* ignore */ }
                summaryCharts[k] = null;
            }
        });
    }

    function setChartLegend(id, items) {
        const el = $(id);
        if (!el) return;
        el.innerHTML = (items || []).map((it) => `
            <li>
                <i style="background:${esc(it.color)}"></i>
                <span>${esc(it.label)}</span>
                <b>${esc(it.value)}</b>
            </li>
        `).join('');
    }

    function makeSummaryChart(key, canvasId, config) {
        if (typeof Chart === 'undefined') return null;
        const canvas = $(canvasId);
        if (!canvas) return null;
        if (summaryCharts[key]) {
            try { summaryCharts[key].destroy(); } catch (_) { /* ignore */ }
            summaryCharts[key] = null;
        }
        summaryCharts[key] = new Chart(canvas, config);
        return summaryCharts[key];
    }

    function renderSummaryCharts(item, rollup) {
        destroySummaryCharts();
        if (!item || typeof Chart === 'undefined') {
            setChartLegend('pscChartCoverageLegend', []);
            setChartLegend('pscChartRatesLegend', []);
            setChartLegend('pscChartCostLegend', []);
            setChartLegend('pscChartStatusLegend', []);
            return;
        }
        const poQty = Math.max(0, Number(item.po_qty) || 0);
        const bomQty = Math.max(0, Number(item.bom_qty) || 0);
        const varQty = Number(item.qty_var) || 0;
        const surplus = Math.max(0, varQty);
        const shortage = Math.max(0, -varQty);
        const uom = String(item.uom || 'EA');
        const covered = Math.min(poQty, bomQty);
        const coverageTone = varQty < 0 ? '#f59e0b' : '#22c55e';

        makeSummaryChart('coverage', 'pscChartCoverage', {
            type: 'doughnut',
            data: {
                labels: ['Covered (BOM)', varQty < 0 ? 'Shortage' : 'Surplus'],
                datasets: [{
                    data: [
                        Math.max(covered, 0.0001),
                        Math.max(varQty < 0 ? shortage : surplus, 0.0001),
                    ],
                    backgroundColor: ['#3b82f6', coverageTone],
                    borderWidth: 0,
                    hoverOffset: 4,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => ` ${ctx.label}: ${Number(ctx.raw || 0).toLocaleString('en-IN')}`,
                        },
                    },
                },
            },
        });
        setChartLegend('pscChartCoverageLegend', [
            { color: '#3b82f6', label: 'PO Qty', value: `${qty(poQty)} ${uom}` },
            { color: '#8b5cf6', label: 'BOM Req', value: `${qty(bomQty)} ${uom}` },
            { color: coverageTone, label: varQty < 0 ? 'Shortage' : 'Surplus', value: `${qty(Math.abs(varQty))} ${uom}` },
        ]);

        const poRate = Math.max(0, Number(item.po_rate) || 0);
        const costRate = Math.max(0, Number(item.avg_costing_rate) || 0);
        makeSummaryChart('rates', 'pscChartRates', {
            type: 'bar',
            data: {
                labels: ['PO Rate', 'Costing Rate'],
                datasets: [{
                    data: [poRate, costRate],
                    backgroundColor: ['#0ea5e9', '#a855f7'],
                    borderRadius: 10,
                    borderSkipped: false,
                    maxBarThickness: 42,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { weight: '700', size: 11 } } },
                    y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,.25)' }, ticks: { font: { size: 10 } } },
                },
            },
        });
        setChartLegend('pscChartRatesLegend', [
            { color: '#0ea5e9', label: 'PO Rate', value: money(poRate) },
            { color: '#a855f7', label: 'Costing Rate', value: money(costRate) },
            {
                color: poRate <= costRate + 0.005 ? '#22c55e' : '#ef4444',
                label: 'Diff',
                value: num(poRate - costRate, 4),
            },
        ]);

        const actual = Math.max(0, Number(rollup?.totActual) || 0);
        const budget = Math.max(0, Number(rollup?.totBudget) || 0);
        makeSummaryChart('cost', 'pscChartCost', {
            type: 'bar',
            data: {
                labels: ['Actual', 'Budget'],
                datasets: [{
                    data: [actual || 0.0001, budget || 0.0001],
                    backgroundColor: ['#06b6d4', '#6366f1'],
                    borderRadius: 10,
                    borderSkipped: false,
                    maxBarThickness: 42,
                }],
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { beginAtZero: true, grid: { color: 'rgba(148,163,184,.25)' }, ticks: { font: { size: 10 } } },
                    y: { grid: { display: false }, ticks: { font: { weight: '700', size: 11 } } },
                },
            },
        });
        setChartLegend('pscChartCostLegend', [
            { color: '#06b6d4', label: 'Σ Actual', value: num(actual, 4) },
            { color: '#6366f1', label: 'Σ Budget', value: num(budget, 4) },
            {
                color: actual <= budget + 0.005 ? '#22c55e' : '#ef4444',
                label: 'Variance',
                value: budget > 0 ? `${(((actual - budget) / budget) * 100).toFixed(2)}%` : '—',
            },
        ]);

        const passN = Number(rollup?.passN) || 0;
        const warnN = Number(rollup?.warnN) || 0;
        const mapN = Number(rollup?.mapN) || 0;
        const statusData = [passN, warnN, mapN];
        const statusSum = statusData.reduce((a, b) => a + b, 0);
        makeSummaryChart('status', 'pscChartStatus', {
            type: 'doughnut',
            data: {
                labels: ['Valid', 'Need Review', 'Mapping'],
                datasets: [{
                    data: statusSum > 0 ? statusData : [1, 0, 0],
                    backgroundColor: ['#22c55e', '#f59e0b', '#f43f5e'],
                    borderWidth: 0,
                    hoverOffset: 4,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
            },
        });
        setChartLegend('pscChartStatusLegend', [
            { color: '#22c55e', label: 'Valid', value: String(passN) },
            { color: '#f59e0b', label: 'Need Review', value: String(warnN) },
            { color: '#f43f5e', label: 'Mapping', value: String(mapN) },
        ]);
    }

    function buildItemChecks(item) {
        const rows = item?.rows || [];
        const hasMaterial = !item || rows.every((r) => String(r.material || item?.material || '').trim() !== '');
        const uoms = new Set(rows.map((r) => String(r.ouom || r.buom || item?.uom || '').toUpperCase()).filter(Boolean));
        const uomOk = !item || uoms.size <= 1;
        const mapped = !item || !itemNeedsMap(item);
        const rateOk = !item || rows.every((r) => {
            const st = rowStatusDisplay(r);
            return st.key === 'ok' || st.key === 'mapping';
        }) || rows.every((r) => {
            const budget = budgetForCompare(r);
            const actual = actualForCompare(r);
            return !(budget > 0 && actual > 0) || actual <= budget + 0.005;
        });
        const qtyOk = item ? item.qty_var >= 0 : false;
        const costOk = mapped && rateOk;
        return [
            { ok: hasMaterial, label: 'Material Code Match' },
            { ok: uomOk, label: 'UOM Match' },
            { ok: mapped, label: 'Costing Mapping' },
            { ok: rateOk, label: 'Rate Validation (Actual vs Budget)' },
            { ok: qtyOk, label: 'Quantity Validation (PO vs BOM)' },
            { ok: costOk, label: 'Costing vs PO Alignment' },
        ];
    }

    function renderChecks(item) {
        const checks = buildItemChecks(item);
        const html = checks.map((c) => `
            <li>
                <span class="material-icons-round ${c.ok ? 'is-ok' : 'is-fail'}" aria-hidden="true">${c.ok ? 'check_circle' : 'error'}</span>
                ${esc(c.label)}
            </li>
        `).join('');
        if ($('pscChecks')) $('pscChecks').innerHTML = html;
        if ($('pscSummaryChecks')) $('pscSummaryChecks').innerHTML = html || '<li class="pwv-item-meta">No checks yet.</li>';
    }

    function renderValidationSummary(item) {
        const clearDl = (id) => { if ($(id)) $(id).innerHTML = ''; };
        if (!item) {
            if ($('pscSummaryTitle')) $('pscSummaryTitle').textContent = 'Select a PO item';
            if ($('pscSummaryMeta')) $('pscSummaryMeta').textContent = 'Material · UOM';
            if ($('pscSummaryBadge')) {
                $('pscSummaryBadge').textContent = '—';
                $('pscSummaryBadge').className = 'pwv-result-badge';
            }
            if ($('pscSummaryMetrics')) $('pscSummaryMetrics').innerHTML = '';
            clearDl('pscSummaryCosting');
            clearDl('pscSummaryCompare');
            clearDl('pscSummaryQty');
            clearDl('pscSummaryCostRollup');
            if ($('pscSummaryChecks')) $('pscSummaryChecks').innerHTML = '';
            renderSummaryCharts(null);
            return;
        }

        const st = item.status || { key: 'ok', cls: 'is-ok', label: 'Valid' };
        const badgeCls = st.key === 'ok' ? 'is-ok' : (st.key === 'mapping' ? 'is-mapping' : 'is-warn');
        if ($('pscSummaryTitle')) $('pscSummaryTitle').textContent = item.name || `Item ${item.po_item}`;
        if ($('pscSummaryMeta')) {
            $('pscSummaryMeta').textContent = `Item ${item.po_item || '—'} · ${item.material || '—'} · ${item.uom || '—'}`;
        }
        if ($('pscSummaryBadge')) {
            $('pscSummaryBadge').textContent = st.label;
            $('pscSummaryBadge').className = `pwv-result-badge ${badgeCls}`;
        }

        const qtyLabel = item.qty_var < 0 ? 'Shortage' : (item.qty_var > 0 ? 'Surplus' : 'Balanced');
        const qtyTone = item.qty_var < 0 ? 'is-warn' : 'is-ok';
        if ($('pscSummaryMetrics')) {
            $('pscSummaryMetrics').innerHTML = `
                <article class="psc-sum-metric"><span>PO Qty</span><strong>${qty(item.po_qty)} ${esc(item.uom)}</strong></article>
                <article class="psc-sum-metric"><span>BOM Req</span><strong>${qty(item.bom_qty)} ${esc(item.uom)}</strong></article>
                <article class="psc-sum-metric ${qtyTone}"><span>Qty Variance</span><strong>${qty(item.qty_var)} (${qtyLabel})</strong></article>
                <article class="psc-sum-metric"><span>PO Rate</span><strong>${money(item.po_rate)}</strong></article>
                <article class="psc-sum-metric"><span>Avg Costing Rate</span><strong>${money(item.avg_costing_rate)}</strong></article>
            `;
        }

        const rows = item.rows || [];
        const first = rows[0] || {};
        const budget = budgetForCompare(first);
        const actual = actualForCompare(first);
        const quote = first.costing_quotation_no || first.quotation || first.vbeln || '—';
        const zcost = first.zcost_item || first.cost_item || first.costing_item_no || '—';
        const section = first.zsection || first.cost_section || first.matgroup || '—';
        const mappedDesc = first.maktx || first.cost_description || '—';
        const poDesc = String(first.mat_desc || first.material_desc || first.description || item.name || '').trim();
        const mapKey = costingMapKey(poDesc, mappedDesc, first);
        const variancePct = (budget > 0 && actual != null && actual > 0)
            ? Number((((actual - budget) / budget) * 100).toFixed(2))
            : null;
        const varianceTxt = variancePct == null ? '—' : `${variancePct}%`;

        if ($('pscSummaryCosting')) {
            $('pscSummaryCosting').innerHTML = `
                <div><dt>Quotation</dt><dd>${esc(quote)}</dd></div>
                <div><dt>zCOST Item</dt><dd>${esc(zcost)}</dd></div>
                <div><dt>Section</dt><dd>${esc(section)}</dd></div>
                <div><dt>Costing Desc</dt><dd title="${esc(mappedDesc)}">${esc(mappedDesc)}</dd></div>
                <div><dt>Mapped By</dt><dd><span class="psc-map-key">${esc(mapKey || '—')}</span></dd></div>
                <div><dt>Mapping</dt><dd>${itemNeedsMap(item) ? 'Required' : 'Linked'}</dd></div>
                <div><dt>Actual Cost</dt><dd>${actual != null ? num(actual, 4) : '—'}</dd></div>
                <div><dt>Budget (TOTALINR)</dt><dd>${budget != null ? num(budget, 4) : '—'}</dd></div>
            `;
        }

        // PO Data vs Costing Data — summary compare only (no line table)
        const poRate = Number(item.po_rate || 0) || 0;
        const costRate = Number(item.avg_costing_rate || 0) || 0;
        const rateDiff = (poRate > 0 || costRate > 0) ? Number((poRate - costRate).toFixed(4)) : null;
        const rateDiffPct = (costRate > 0)
            ? Number((((poRate - costRate) / costRate) * 100).toFixed(2))
            : null;
        const rateOk = rateDiff == null || rateDiff <= 0.005;
        const qtyOk = Number(item.qty_var || 0) >= 0;
        if ($('pscSummaryCompare')) {
            $('pscSummaryCompare').innerHTML = `
                <div><dt>PO Material Desc</dt><dd title="${esc(poDesc)}">${esc(poDesc || '—')}</dd></div>
                <div><dt>Costing Matrix</dt><dd title="${esc(mappedDesc)}">${esc(mappedDesc || '—')}</dd></div>
                <div><dt>PO Rate</dt><dd>${money(poRate)}</dd></div>
                <div><dt>Costing Rate (PURP)</dt><dd>${money(costRate)}</dd></div>
                <div><dt>Rate Diff (PO − Cost)</dt><dd class="${rateOk ? '' : 'is-warn-val'}">${rateDiff != null ? num(rateDiff, 4) : '—'}${rateDiffPct != null ? ` (${rateDiffPct}%)` : ''}</dd></div>
                <div><dt>Actual vs Budget</dt><dd class="${(variancePct == null || variancePct <= 0) ? '' : 'is-warn-val'}">${actual != null ? num(actual, 4) : '—'} / ${budget != null ? num(budget, 4) : '—'} (${esc(varianceTxt)})</dd></div>
                <div><dt>PO Qty vs BOM</dt><dd class="${qtyOk ? '' : 'is-warn-val'}">${qty(item.po_qty)} / ${qty(item.bom_qty)} (${qtyLabel})</dd></div>
                <div><dt>Result</dt><dd>${esc(st.label)}</dd></div>
            `;
        }

        let totGarment = 0;
        let totBom = 0;
        let totActual = 0;
        let totBudget = 0;
        let passN = 0;
        let warnN = 0;
        let mapN = 0;
        rows.forEach((r) => {
            const rst = rowStatusDisplay(r);
            const b = budgetForCompare(r);
            const a = actualForCompare(r);
            totGarment += Number(r.so_qty || r.prwise_so_qty || r.sale_order_quantity || 0) || 0;
            totBom += Number(r.reqqty || r.req_bom_quantity || 0) || 0;
            if (a != null) totActual += Number(a) || 0;
            if (b != null) totBudget += Number(b) || 0;
            if (rst.key === 'ok') passN += 1;
            else if (rst.key === 'mapping') mapN += 1;
            else warnN += 1;
        });
        const soCount = rows.length;
        if ($('pscSummaryQty')) {
            $('pscSummaryQty').innerHTML = `
                <div><dt>SO Lines</dt><dd>${soCount}</dd></div>
                <div><dt>Total Garment Qty</dt><dd>${qty(totGarment)}</dd></div>
                <div><dt>Total BOM Req</dt><dd>${qty(totBom)}</dd></div>
                <div><dt>Valid / Review / Mapping</dt><dd>${passN} / ${warnN} / ${mapN}</dd></div>
            `;
        }
        if ($('pscSummaryCostRollup')) {
            $('pscSummaryCostRollup').innerHTML = `
                <div><dt>Σ Actual Cost</dt><dd>${soCount ? num(totActual, 4) : '—'}</dd></div>
                <div><dt>Σ Budget (TOTALINR)</dt><dd>${soCount ? num(totBudget, 4) : '—'}</dd></div>
                <div><dt>Rate Status</dt><dd class="${rateOk ? '' : 'is-warn-val'}">${rateOk ? 'Within budget' : 'Over costing rate'}</dd></div>
                <div><dt>Overall</dt><dd>${esc(st.label)}</dd></div>
            `;
        }

        renderSummaryCharts(item, {
            totActual, totBudget, passN, warnN, mapN,
        });
        renderChecks(item);
    }

    function setTab(tab) {
        let next = tab || 'exiting';
        if (next === 'so') next = 'exiting';
        activeTab = next;
        document.querySelectorAll('#pscDetail .pwv-tab').forEach((btn) => {
            const on = btn.getAttribute('data-tab') === activeTab;
            btn.classList.toggle('is-on', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        document.querySelectorAll('#pscDetail .pwv-tab-panel').forEach((panel) => {
            const on = panel.getAttribute('data-panel') === activeTab;
            panel.hidden = !on;
            panel.classList.toggle('is-on', on);
            if (on) panel.removeAttribute('aria-hidden');
            else panel.setAttribute('aria-hidden', 'true');
        });
        const lower = document.querySelector('#pscDetail .pwv-lower-grid');
        if (lower) lower.hidden = activeTab !== 'summary';
        page.classList.toggle('is-psc-summary-tab', activeTab === 'summary');
        if (activeTab === 'charges' && activePo) {
            void loadChargesFromSap(activePo);
        }
        if (activeTab === 'summary') {
            requestAnimationFrame(() => {
                Object.values(summaryCharts).forEach((ch) => {
                    try { ch?.resize?.(); } catch (_) { /* ignore */ }
                });
            });
        }
    }

    function exportCsv() {
        if (!asideItems.length) {
            toast('Nothing to export');
            return;
        }
        const lines = [['PO', 'Item', 'Material', 'Name', 'PO Qty', 'BOM Qty', 'Qty Var', 'PO Rate', 'Costing Rate', 'Status']];
        asideItems.forEach((it) => {
            lines.push([
                activePo, it.po_item, it.material, it.name, it.po_qty, it.bom_qty,
                it.qty_var, it.po_rate, it.avg_costing_rate, it.status.label,
            ]);
        });
        const csv = lines.map((row) => row.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `posalecosting-${activePo || 'export'}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    async function passPo() {
        if (!cfg.canPass) {
            toast('You do not have Pass PO permission');
            return;
        }
        if (!activePo) return;
        syncPassButton();
        if ($('pscPassBtn')?.disabled) {
            toast($('pscPassBtn')?.title || 'Cannot Pass PO yet');
            return;
        }
        if (asideItems.some((it) => it.status.key === 'mapping')) {
            toast('Map all Mapping Required items first');
            return;
        }
        if (validatePayload?.summary?.can_pass_po === false) {
            toast('PO has validation exceptions — fix in workbench or remap before Pass PO');
            return;
        }
        // Prefer full workbench e-sign / pass flow (same as purchase-order costing)
        const ok = await confirmDialog({
            title: 'Pass & e-sign',
            message: `Open Pass & e-sign for PO ${activePo} in a new tab?`,
            confirmLabel: 'Open e-sign',
            cancelLabel: 'Cancel',
            tone: 'primary',
            icon: 'verified',
        });
        if (!ok) return;
        // Keep window.opener so Approved can close e-sign tab and refresh the list
        window.open(workbenchUrl(activePo, 'pass'), 'pscPassEsign');
    }

    /** Drop a PO from the in-memory Released list immediately (before refetch). */
    function removePoFromListView(poRaw) {
        const po = digits(poRaw);
        if (!po) return;
        const match = (v) => samePoKey(v, po);
        listRows = (listRows || []).filter((r) => !match(r.purchase_order));
        listFiltered = (listFiltered || []).filter((r) => !match(r.purchase_order));
        if (listServerTotal > 0) listServerTotal = Math.max(0, listServerTotal - 1);
        clearValidateCache(po);
        applyListFilter();
    }

    /**
     * Called from Pass/e-sign tab after SAP Approved succeeds.
     * Leave PO detail, land on Released PO list (?list=1), drop the approved PO, refresh KPIs.
     */
    function refreshAfterPoApproved(approvedPo) {
        const po = digits(approvedPo);
        toast(po ? `PO ${po} approved — refreshing list…` : 'PO approved — refreshing list…');

        let urlPo = '';
        try {
            urlPo = digits(new URL(window.location.href).searchParams.get('po') || '');
        } catch (_) { /* ignore */ }
        const wasDetail = !!(activePo || urlPo)
            && (!po || digits(activePo || urlPo) === po || !activePo);

        if (activePo && (!po || digits(activePo) === po)) {
            activePo = '';
            validatePayload = null;
            costLines = [];
            asideItems = [];
            activeItemKey = '';
            closeMatchPicker();
            closeFormulaPop();
        } else if (!activePo && urlPo && (!po || urlPo === po)) {
            validatePayload = null;
            costLines = [];
            asideItems = [];
            activeItemKey = '';
            closeMatchPicker();
            closeFormulaPop();
        }

        if (po) removePoFromListView(po);
        listItemCache = Object.create(null);

        // Always show Released PO list with updated values (replace ?po= with ?list=1)
        showList();
        setUrlPo('', { list: true });
        try { window.focus(); } catch (_) { /* ignore */ }

        void fetchList({ page: listPage || 1, po: '', resetCache: true });

        // If this tab was PO detail and another Released list tab opened us, close detail tab
        if (wasDetail) {
            try {
                if (window.opener && !window.opener.closed) {
                    window.setTimeout(() => {
                        try { window.close(); } catch (_) { /* ignore */ }
                    }, 150);
                }
            } catch (_) { /* ignore */ }
        }
    }

    /** After Save Signed PDF — refresh badges; keep PO if still Released. */
    function refreshAfterPoSigned(signedPo) {
        const po = digits(signedPo);
        toast(po ? `PO ${po} signed — refreshing list…` : 'PO signed — refreshing list…');
        if (po) {
            clearValidateCache(po);
            syncListRow(po);
        }
        void fetchList({ page: listPage || 1, po: '', resetCache: false });
    }

    function onExternalPoApproved(ev) {
        let data = ev?.data;
        if (typeof data === 'string') {
            try { data = JSON.parse(data); } catch (_) { data = null; }
        }
        if (!data) return;
        if (data.type === 'psc-po-signed') {
            refreshAfterPoSigned(data.po);
            return;
        }
        if (data.type === 'psc-po-approved') {
            refreshAfterPoApproved(data.po);
        }
    }

    function backToSearch() {
        const leavingPo = String(activePo || '');
        activePo = '';
        validatePayload = null;
        costLines = [];
        asideItems = [];
        activeItemKey = '';
        closeMatchPicker();
        if (listLoadedOnce) {
            if (leavingPo) {
                syncListRow(leavingPo);
                const bare = leavingPo.replace(/^0+/, '') || leavingPo;
                if (bare !== leavingPo) syncListRow(bare);
            }
            setUrlPo('', { list: true });
            showList();
            applyListFilter();
            return;
        }
        setUrlPo('');
        showLookup();
        if ($('pscPoInput')) {
            $('pscPoInput').focus();
            $('pscPoInput').select();
        }
    }

    function backToFilters() {
        activePo = '';
        closeMatchPicker();
        stopListValidation();
        setUrlPo('');
        page.classList.remove('is-psc-list', 'is-costing-bulk');
        showLookup();
        if ($('pscPoInput')) $('pscPoInput').focus();
    }

    function lineKey(line, i) {
        return [
            String(line.quotation_no || ''),
            String(line.so_item || ''),
            String(line.line_no || ''),
            String(line.item || ''),
            String(line.maktx || line.description || ''),
            String(i),
        ].join('|');
    }

    function lineBudgetPerGmt(line) {
        if (!line) return null;
        const tot = nVal(line.total_inr);
        // Direct zCOST TOTALINR — no TOTALINR ÷ GROSS calculation
        if (tot !== null && tot > 0) {
            return Math.round(tot * 10000) / 10000;
        }
        return nVal(line.budget_per_gmt) ?? nVal(line.rate) ?? nVal(line.purp) ?? nVal(line.net_price);
    }

    function sectionsForPoRow(r) {
        const g = String(r?.matgroup || r?.material_group || '').toUpperCase();
        const d = String(r?.mat_desc || r?.material_desc || r?.description || '').toUpperCase();
        const blob = `${g} ${d}`;
        // Fabric → Fabric sheet only; everything else trims-related → Trim sheet only.
        // Never invoice Packing (to_Packing) or Special/Others (to_Special).
        if (/FABRIC|FAB/.test(g) || /\bFABRIC\b/.test(blob)) return ['Fabric'];
        return ['Trim'];
    }

    function quotationForRow(r) {
        const fromRow = String(
            r?.costing_quotation_no || r?.matched_quotation || r?.customer_quotation || r?.quotation || ''
        ).replace(/\D/g, '');
        if (fromRow) return fromRow;
        for (const it of asideItems) {
            for (const row of it.rows || []) {
                const q = String(row.costing_quotation_no || row.matched_quotation || '').replace(/\D/g, '');
                if (q) return q;
            }
        }
        const first = costLines.find((l) => String(l.quotation_no || l.costing_quotation_no || '').replace(/\D/g, ''));
        return first
            ? String(first.quotation_no || first.costing_quotation_no || '').replace(/\D/g, '')
            : '';
    }

    function candidateLinesForRow(r) {
        const wantSections = sectionsForPoRow(r).map((s) => s.toLowerCase());
        const wantQuote = quotationForRow(r);
        const matCode = String(r.material || '').trim().toLowerCase();
        const mat = selectedMat();
        const pool = costLines || [];

        const passesMat = (line) => {
            const sheet = String(line.section || '');
            // Never use invoice Packing / Special sheets
            if (sheet === 'Packing' || sheet === 'Special') return false;
            if (/^packing$/i.test(String(line.zsection || '').trim())) return false; // Trims lines only
            if (mat === 'fabric' && sheet !== 'Fabric') return false;
            if (mat === 'trims' && sheet !== 'Trim') return false;
            return true;
        };
        const passesSection = (line) => {
            const sheet = String(line.section || '').toLowerCase();
            // Exclude invoice Packing + Special/Others sheets entirely
            if (sheet === 'packing' || sheet === 'special') return false;
            if (!wantSections.length) return sheet === 'fabric' || sheet === 'trim';
            if (wantSections.includes(sheet)) return true;
            if (!sheet) {
                const item = String(line.item || line.material || '').toLowerCase();
                return !!(matCode && item && (item === matCode || item.includes(matCode) || matCode.includes(item)));
            }
            return false;
        };
        const quoteOf = (line) => String(
            line.quotation_no || line.costing_quotation_no || line.parent_quotation_no || ''
        ).replace(/\D/g, '');

        // 1) Prefer same quotation + section (Trim/Special for buttons)
        let list = pool.filter((line) => {
            if (!passesMat(line) || !passesSection(line)) return false;
            if (wantQuote) {
                const lq = quoteOf(line);
                if (lq && lq !== wantQuote) return false;
            }
            return true;
        });
        // 2) Same quotation, any section (except fabric when trims)
        if (!list.length && pool.length && wantQuote) {
            list = pool.filter((line) => {
                if (!passesMat(line)) return false;
                const lq = quoteOf(line);
                return !lq || lq === wantQuote;
            });
        }
        // 3) Section-matched lines from any quotation (API often has Trim under a different VBELN)
        if (!list.length && pool.length) {
            list = pool.filter((line) => passesMat(line) && passesSection(line));
        }
        // 4) Last resort — all non-fabric lines so Map Costing is never blank when API has data
        if (!list.length && pool.length) {
            list = pool.filter((line) => passesMat(line));
        }
        return list;
    }

    function matchRemarkForLine(r, line) {
        const matCode = String(r.material || '').trim().toUpperCase();
        const item = String(line.item || line.material || '').trim().toUpperCase();
        const poDesc = String(r.mat_desc || r.material_desc || '').trim().toUpperCase();
        const costDesc = String(line.maktx || line.description || '').trim().toUpperCase();
        if (matCode && item && (matCode === item || item.includes(matCode) || matCode.includes(item))) {
            return 'Exact material code match';
        }
        if (poDesc && costDesc && (poDesc === costDesc || costDesc.includes(poDesc.slice(0, 24)) || poDesc.includes(costDesc.slice(0, 24)))) {
            return 'Exact description match';
        }
        const sec = String(line.section || line.zsection || '').trim();
        return sec ? `Same section (${sec})` : 'Same material group section';
    }

    function syncChangeMapButton(item) {
        const btn = $('pscChangeMapBtn');
        const label = $('pscChangeMapBtnLabel');
        if (!btn) return;
        const canMap = !!(item && (item.rows || []).length);
        btn.hidden = !canMap;
        btn.disabled = !canMap;
        const needs = !!(item && itemNeedsMap(item));
        if (label) label.textContent = needs ? 'Map Costing' : 'Change Mapping';
        btn.title = needs
            ? 'Open costing rows — select one and save mapping'
            : 'Wrong mapping? Open again, select another costing row, and save';
        btn.classList.toggle('is-need-map', needs);
    }

    function openActiveItemMapping() {
        const item = asideItems.find((x) => x.key === activeItemKey) || asideItems[0] || null;
        if (!item) {
            toast('Select a PO item first');
            return;
        }
        openMatchPicker(item);
    }

    function openMatchPicker(item) {
        if (!item) {
            toast('Select a PO item first');
            return;
        }
        const row = (item.rows || []).find((r) => needsMapping(r)) || (item.rows || [])[0] || null;
        if (!row) {
            toast('No PO item available for mapping');
            return;
        }
        matchRow = row;
        matchPickKey = String(row.matched_line_key || '');
        const alreadyMapped = hasCostingLink(row);
        const sections = sectionsForPoRow(row);
        const sectionHint = sections.length === 1 ? sections[0] : sections.join(' / ');
        if ($('pscMatchTitle')) {
            $('pscMatchTitle').textContent = alreadyMapped ? 'Change Costing Mapping' : 'Manual Costing Mapping';
        }
        if ($('pscMatchDesc')) {
            $('pscMatchDesc').textContent = alreadyMapped
                ? `PO Item ${row.poitem || row.po_item || item.po_item || '—'} · ${row.matgroup || '—'} — already mapped; pick a different ${sectionHint} line if wrong.`
                : `PO Item ${row.poitem || row.po_item || item.po_item || '—'} · ${row.matgroup || '—'} — showing ${sectionHint} zCOST lines only.`;
        }
        if ($('pscMatchRemapHint')) $('pscMatchRemapHint').hidden = !alreadyMapped;
        if ($('pscMatchApplyLabel')) {
            $('pscMatchApplyLabel').textContent = alreadyMapped ? 'Update Mapping' : 'Map & Validate';
        }
        const quote = quotationForRow(row);
        const meta = $('pscMatchMeta');
        if (meta) {
            meta.innerHTML = `
                <div><small>PO Item</small><b>${esc(row.poitem || row.po_item || item.po_item || '—')}</b></div>
                <div><small>Material Code</small><b title="${esc(row.material || item.material || '')}">${esc(row.material || item.material || '—')}</b></div>
                <div class="is-wide"><small>PO Description</small><b title="${esc(item.name || '')}">${esc(row.mat_desc || row.material_desc || item.name || '—')}</b></div>
                <div><small>SO / Style</small><b>${esc(row.salordno || row.sales_order || '—')} / ${esc(row.style || '—')}</b></div>
                <div><small>PO Qty</small><b>${esc(qty(row.tot_poqty || row.order_qty || item.po_qty || 0))} ${esc(row.ouom || item.uom || '')}</b></div>
                <div><small>PO Price</small><b>${esc(fmtStep(row.porate ?? row.net_price ?? item.po_rate, 4))} ${esc(row.po_currency || row.currency || '')}</b></div>
                <div><small>Mat Group / Section</small><b>${esc(row.matgroup || '—')} · <span class="pcw-match-sec-filter">${esc(sectionHint)}</span></b></div>
            `;
        }
        if ($('pscMatchTableTitle')) {
            $('pscMatchTableTitle').textContent = quote
                ? `Select Matching ${sectionHint} Row · Quotation ${quote}`
                : `Select Matching ${sectionHint} Costing Row`;
        }
        if ($('pscMatchSearch')) $('pscMatchSearch').value = '';
        renderMatchList();
        const pop = $('pscMatchPop');
        if (!pop) {
            toast('Mapping panel is missing — refresh the page');
            return;
        }
        // Keep panel above clipped scroll containers
        if (pop.parentElement !== document.body) {
            document.body.appendChild(pop);
        }
        pop.hidden = false;
        pop.setAttribute('aria-hidden', 'false');
        requestAnimationFrame(() => pop.classList.add('is-open'));
        document.body.classList.add('pcw-match-offcanvas-open');
        if ($('pscMatchApply')) $('pscMatchApply').disabled = !matchPickKey;
        $('pscMatchSearch')?.focus();
    }

    function closeMatchPicker() {
        const pop = $('pscMatchPop');
        if (pop) {
            pop.classList.remove('is-open');
            pop.setAttribute('aria-hidden', 'true');
            window.setTimeout(() => {
                if (!pop.classList.contains('is-open')) pop.hidden = true;
            }, 280);
        }
        document.body.classList.remove('pcw-match-offcanvas-open');
        matchRow = null;
        matchPickKey = '';
    }

    /** Sheet "Section" column (ZSECTION): Threads / Lining / Packing / Label / Tags / Button … */
    function zsectionLabel(line) {
        const z = String(line?.zsection || '').trim();
        if (!z) return '';
        const up = z.toUpperCase();
        if (up === 'LINNING' || up === 'LINING') return 'Lining';
        if (up === 'T.FABRIC') return 'T.Fabric';
        return z.charAt(0).toUpperCase() + z.slice(1).toLowerCase();
    }

    function renderMatchList() {
        const list = $('pscMatchList');
        if (!list || !matchRow) return;
        const q = String($('pscMatchSearch')?.value || '').trim().toLowerCase();
        let lines = candidateLinesForRow(matchRow);
        if (q) {
            lines = lines.filter((line) => {
                const blob = [
                    line.item, line.material, line.maktx, line.description,
                    line.quotation_no, line.section, line.rate, line.currency,
                ].join(' ').toLowerCase();
                return blob.includes(q);
            });
        }
        if (!lines.length) {
            const allCount = Array.isArray(validatePayload?.all_cost_lines)
                ? validatePayload.all_cost_lines.length
                : costLines.length;
            list.innerHTML = `<div class="pcw-match-empty">
                <span class="material-icons-round" style="font-size:32px;color:#f59e0b;display:block;margin-bottom:6px;">search_off</span>
                <p style="margin:0;font-weight:700;color:#334155;">
                    ${allCount
                        ? 'No matching zCOST lines for this filter. Clear search or reopen Map Costing.'
                        : 'No zCOST candidates found for this PO (Fabric / Trim sheets only). Re-search the PO to reload costing lines.'}
                </p>
            </div>`;
            list._pscLines = [];
            return;
        }
        const header = `<div class="pcw-match-list-head" aria-hidden="true">
            <span class="pcw-mcol-pick"></span>
            <span class="pcw-mcol-quote">Quotation</span>
            <span class="pcw-mcol-item">ZCOST Item</span>
            <span class="pcw-mcol-section">Section</span>
            <span class="pcw-mcol-desc">Costing Description</span>
            <span class="pcw-mcol-total">Total INR</span>
            <span class="pcw-mcol-gross">Gross</span>
            <span class="pcw-mcol-uom">UOM</span>
            <span class="pcw-mcol-budget">Budget / GMT</span>
            <span class="pcw-mcol-remark">Remarks</span>
        </div>`;
        const cards = lines.slice(0, 120).map((line, i) => {
            const key = lineKey(line, i);
            const checked = key === matchPickKey ? ' checked' : '';
            const rate = lineBudgetPerGmt(line);
            const section = String(line.section || line.zsection || '—');
            const quote = String(line.quotation_no || line.costing_quotation_no || '—');
            const item = String(line.item || line.material || '—');
            // Costing Description = MAKTX only (do not fall back to ITEM codes)
            const descTxt = String(line.maktx || line.description || '').trim() || '—';
            const totInr = nVal(line.total_inr);
            const gross = nVal(line.gross);
            const uom = String(line.unit || line.buom || line.uom || line.wid_siz || '—');
            const curr = String(line.currency || 'INR').toUpperCase() === 'IND' ? 'INR' : String(line.currency || 'INR');
            const remark = matchRemarkForLine(matchRow, line);
            return `<label class="pcw-match-option${checked ? ' is-active' : ''}" data-key="${esc(key)}">
                <span class="pcw-mcol-pick"><input type="radio" name="pscMatchPick" value="${esc(key)}"${checked}></span>
                <span class="pcw-mcol-quote" title="${esc(quote)}">${esc(quote)}</span>
                <span class="pcw-mcol-item" title="${esc(item)}">${esc(item)}</span>
                <span class="pcw-mcol-section"><span class="pcw-nav-chip is-sec-${esc(String(line.section || '').toLowerCase())}" title="${esc(section)}">${esc(zsectionLabel(line) || section)}</span></span>
                <span class="pcw-mcol-desc" title="${esc(descTxt)}">${esc(descTxt)}</span>
                <span class="pcw-mcol-total">${totInr !== null ? esc(fmtStep(totInr, 4)) : '—'}</span>
                <span class="pcw-mcol-gross">${gross !== null ? esc(fmtStep(gross, 4)) : '—'}</span>
                <span class="pcw-mcol-uom">${esc(uom)}</span>
                <span class="pcw-mcol-budget"><b>${rate !== null ? esc(fmtStep(rate, 4)) : '—'}</b> <small>${esc(curr)}</small></span>
                <span class="pcw-mcol-remark">${esc(remark)}</span>
            </label>`;
        }).join('');
        list.innerHTML = header + cards;
        list._pscLines = lines.slice(0, 120);
    }

    async function persistManualMapping(r, line) {
        const po = activePo || String(r?.pono || r?.purchase_order || '').replace(/\D/g, '');
        if (!po || !r) return false;
        const payload = {
            purchase_order: po,
            po_item: String(r.poitem || r.po_item || ''),
            material: String(r.material || ''),
            mat_cat: selectedMat(),
            quotation_no: String(line?.quotation_no || line?.costing_quotation_no || r.costing_quotation_no || ''),
            zcost_item: String(line?.item || r.zcost_item || r.cost_item || ''),
            maktx: String(line?.maktx || line?.description || r.maktx || ''),
            zsection: String(line?.zsection || line?.section || r.zsection || ''),
            total_inr: nVal(line?.total_inr ?? r.total_inr),
            gross: nVal(line?.gross ?? r.gross),
            currency: String(line?.currency || r.budget_currency || 'INR'),
            convr: nVal(line?.convr ?? r.budget_conv_rt),
            unit: String(line?.unit || r.buom || ''),
            line_no: String(line?.line_no || r.matched_line_no || ''),
            matched_line_key: String(matchPickKey || r.matched_line_key || ''),
            budget_cost_per_gmt: lineBudgetPerGmt(line),
            budget_cost_per_piece: nVal(line?.total_inr ?? r.total_inr),
            cost_description: String(line?.maktx || line?.description || r.maktx || ''),
        };
        try {
            const res = await fetch(cfg.manualMapUrl, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || `HTTP ${res.status}`);
            }
            return true;
        } catch (err) {
            toast(`Mapped, but save failed: ${err.message || err}`, 4500);
            return false;
        }
    }

    async function onMatchApply() {
        if (!matchRow || !matchPickKey) return;
        const list = $('pscMatchList');
        const lines = list?._pscLines || [];
        const line = lines.find((l, i) => lineKey(l, i) === matchPickKey);
        if (!line) return;
        const applyBtn = $('pscMatchApply');
        if (applyBtn) {
            applyBtn.disabled = true;
            applyBtn.setAttribute('aria-busy', 'true');
        }
        const wasRemap = String($('pscMatchApplyLabel')?.textContent || '').includes('Update')
            || hasCostingLink(matchRow);
        const keepItem = String(activeItemKey || matchRow?.key || '');
        // Same order as workbench: apply locally → persist → refresh UI (no stuck full-page spinner)
        matchRow.matched_line_key = matchPickKey;
        applyCostLineToRow(matchRow, line);
        try {
            const saved = await persistManualMapping(matchRow, line);
            closeMatchPicker();
            asideItems = buildAsideItems(validatePayload?.records || []);
            if (activePo && validatePayload) {
                cacheListValidateResult(activePo, validatePayload);
            }
            renderDetailShell();
            const nextKey = keepItem && asideItems.some((it) => it.key === keepItem)
                ? keepItem
                : (asideItems[0]?.key || '');
            if (nextKey) selectItem(nextKey, { openMap: false });
            syncPassButton();
            if (saved) {
                toast(wasRemap ? 'Mapping updated' : 'Mapping saved');
                // Background SAP refresh — do not block UI with "Opening from session cache"
                void softRefreshActivePo();
            } else {
                toast('Mapped locally — server save failed', 4500);
            }
        } catch (err) {
            toast(err?.message || 'Could not apply mapping', 4500);
        } finally {
            if (applyBtn) {
                applyBtn.disabled = false;
                applyBtn.removeAttribute('aria-busy');
            }
            setLoading(false);
        }
    }

    async function sapRevertPo() {
        if (!cfg.canSapRevert) {
            toast('You do not have SAP Revert permission');
            return;
        }
        if (!activePo) return;
        const ok = await confirmDialog({
            title: 'SAP Revert',
            message: `SAP Revert PO ${activePo}?\n\nPOApprovalSet Value will be sent as empty ("").`,
            confirmLabel: 'Revert in SAP',
            cancelLabel: 'Cancel',
            tone: 'danger',
            icon: 'undo',
        });
        if (!ok) return;
        const btn = $('pscSapRevertBtn');
        if (btn) btn.disabled = true;
        setLoading(true, `SAP reverting PO ${activePo}…`);
        try {
            const res = await fetch(cfg.passUrl, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                body: JSON.stringify({ po: activePo, value: '', action: 'revert' }),
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json || json.success === false) {
                throw new Error(json?.message || json?.error || 'SAP Revert failed');
            }
            toast(json.message || `PO ${activePo} reverted`);
            if (validatePayload) {
                validatePayload.approved_status = 'NotApproved';
                if (validatePayload.header) {
                    validatePayload.header.approved_status = 'NotApproved';
                    validatePayload.header.ApprovedStatus = 'NotApproved';
                }
            }
            await openPo(activePo);
        } catch (err) {
            toast(err.message || 'SAP Revert failed');
            setLoading(false);
            syncPassButton();
        } finally {
            syncPassButton();
        }
    }

    async function portalRevertPo(poOverride, btnEl) {
        if (!cfg.canPortalRevert) {
            toast('You do not have Portal Revert permission');
            return;
        }
        const po = digits(poOverride || activePo);
        if (!po) return;
        const ok = await confirmDialog({
            title: 'Portal Revert',
            message: `Portal Revert PO ${po}?\n\n`
                + '• Deletes rows from po_release_log\n'
                + '• Deletes PO PDF / e-sign files\n\n'
                + 'This does NOT call SAP.',
            confirmLabel: 'Revert on Portal',
            cancelLabel: 'Cancel',
            tone: 'danger',
            icon: 'delete_forever',
        });
        if (!ok) return;
        const btn = btnEl || $('pscPortalRevertBtn');
        const label = btn?.querySelector('span:last-child');
        const prevLabel = label?.textContent || 'Portal Revert';
        if (btn) btn.disabled = true;
        if (label) label.textContent = 'Reverting…';
        if (!btnEl) setLoading(true, `Portal reverting PO ${po}…`);
        try {
            const res = await fetch(cfg.portalRevertUrl, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                body: JSON.stringify({ po, action: 'portal_revert' }),
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json || json.success === false) {
                throw new Error(json?.message || json?.error || 'Portal revert failed');
            }
            toast(json.message || 'Portal revert completed');
            if (activePo && digits(activePo) === po) {
                await openPo(activePo);
            } else if (listLoadedOnce) {
                void fetchList({ page: listPage, resetCache: true });
            }
        } catch (err) {
            toast(err.message || 'Portal revert failed');
            if (!btnEl) setLoading(false);
            syncPassButton();
        } finally {
            if (btnEl && label) label.textContent = prevLabel;
            if (btnEl && cfg.canPortalRevert) btnEl.disabled = false;
            syncPassButton();
        }
    }

    function bind() {
        bindLookupBrandDropdown();
        bindHeaderBrandDropdown();

        document.querySelectorAll('input[name="psc_hdr_mat"]').forEach((radio) => {
            radio.addEventListener('change', () => {
                if (!radio.checked) return;
                setMat(radio.value);
                if (listLoadedOnce || page.classList.contains('is-psc-list')) {
                    applyHeaderListFilters({ openPo: false });
                }
            });
        });
        $('pscListHeaderFilters')?.addEventListener('submit', (e) => {
            e.preventDefault();
            applyHeaderListFilters({ openPo: true });
        });
        $('pscHdrBackBtn')?.addEventListener('click', () => backToFilters());
        $('pscHdrListPo')?.addEventListener('input', () => {
            const el = $('pscHdrListPo');
            if (!el) return;
            el.value = digits(el.value).slice(0, 10);
        });

        document.querySelectorAll('.psc-lk-mat').forEach((btn) => {
            btn.addEventListener('click', () => {
                setMat(btn.getAttribute('data-mat') || 'all');
            });
        });

        $('pscPoInput')?.addEventListener('input', () => {
            const el = $('pscPoInput');
            if (!el) return;
            el.value = digits(el.value).slice(0, 10);
            const err = $('pscLookupError');
            if (err) err.hidden = true;
        });

        $('pscLookupForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const err = $('pscLookupError');
            if (err) {
                err.hidden = true;
                err.textContent = '';
            }
            setMat($('pscMat')?.value || matCat || 'all');
            listBrand = selectedBrand();
            $('pscLkBrandDropdown')?.classList.remove('is-open');
            const brandMenu = $('pscLkBrandMenu');
            if (brandMenu) brandMenu.hidden = true;
            $('pscLkBrandTrigger')?.setAttribute('aria-expanded', 'false');

            const po = digits($('pscPoInput')?.value || '').slice(0, 10);
            // PO entered → open validation detail (not NotApproved list, which often returns empty)
            if (po) {
                void openPo(po);
                return;
            }
            void fetchList({ page: 1, po: '' });
        });

        $('pscListChangeFilters')?.addEventListener('click', () => backToFilters());
        $('pscListExcelBtn')?.addEventListener('click', () => exportListCsv());
        $('pscListPrev')?.addEventListener('click', () => {
            if (listPage <= 1 || listFetching) return;
            void fetchList({ page: listPage - 1, po: listPoFilter });
        });
        $('pscListNext')?.addEventListener('click', () => {
            if (listPage >= listPageCount || listFetching) return;
            void fetchList({ page: listPage + 1, po: listPoFilter });
        });
        $('pscListSearch')?.addEventListener('input', () => {
            listQuickQ = String($('pscListSearch').value || '');
            const clear = $('pscListSearchClear');
            if (clear) clear.style.display = listQuickQ ? '' : 'none';
            applyListFilter();
        });
        $('pscListSearchClear')?.addEventListener('click', () => {
            if ($('pscListSearch')) $('pscListSearch').value = '';
            listQuickQ = '';
            const clear = $('pscListSearchClear');
            if (clear) clear.style.display = 'none';
            applyListFilter();
        });
        $('pscStatusFilter')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.psc-status-seg-btn');
            if (!btn) return;
            setListStatusFilter(btn.getAttribute('data-status-filter') || '');
        });
        $('pscListKpis')?.addEventListener('click', (e) => {
            const card = e.target.closest('.pcb-kpi.is-filter');
            if (!card) return;
            const next = String(card.getAttribute('data-status-filter') || '');
            // Click same active card again → clear filter
            setListStatusFilter(listStatusFilter === next ? '' : next);
        });
        $('pscListKpis')?.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const card = e.target.closest('.pcb-kpi.is-filter');
            if (!card) return;
            e.preventDefault();
            const next = String(card.getAttribute('data-status-filter') || '');
            setListStatusFilter(listStatusFilter === next ? '' : next);
        });
        $('pscListBody')?.addEventListener('click', (e) => {
            const remarksBtn = e.target.closest('button.pcb-remarks-btn');
            if (remarksBtn) {
                e.preventDefault();
                e.stopPropagation();
                const po = remarksBtn.getAttribute('data-po');
                if (po) window.open(workbenchUrl(po, 'remarks'), '_blank', 'noopener');
                return;
            }
            const sentBtn = e.target.closest('button.pcb-sent-btn');
            if (sentBtn) {
                e.preventDefault();
                e.stopPropagation();
                if (sentBtn.disabled || cfg.canEsign === false) {
                    toast('You do not have Sent / eSign access');
                    return;
                }
                const po = sentBtn.getAttribute('data-po');
                if (po) window.open(workbenchUrl(po, 'sent'), '_blank', 'noopener');
                return;
            }
            const mailBtn = e.target.closest('button.pcb-mail-btn');
            if (mailBtn) {
                e.preventDefault();
                e.stopPropagation();
                const tip = mailBtn.getAttribute('title') || 'No sent / receive log';
                toast(tip, 4000);
                return;
            }
            const esignBtn = e.target.closest('button.pcb-esign-btn');
            if (esignBtn) {
                e.preventDefault();
                e.stopPropagation();
                if (esignBtn.disabled || cfg.canEsign === false) {
                    toast('You do not have eSign access');
                    return;
                }
                const po = esignBtn.getAttribute('data-po');
                if (po) window.open(workbenchUrl(po, 'esign'), '_blank', 'noopener');
                return;
            }
            const revertBtn = e.target.closest('button.pcb-portal-revert-btn');
            if (revertBtn) {
                e.preventDefault();
                e.stopPropagation();
                void portalRevertPo(revertBtn.getAttribute('data-po'), revertBtn);
                return;
            }
            const pdfBtn = e.target.closest('button.pcb-pdf-btn');
            if (pdfBtn) {
                e.preventDefault();
                e.stopPropagation();
                const po = pdfBtn.getAttribute('data-po');
                const href = pdfUrlFor(po);
                if (href) window.open(href, '_blank', 'noopener');
                return;
            }
            // Only PO number link opens detail — ignore rest of the row
            const link = e.target.closest('a.pcb-po-link[data-po]');
            if (!link) return;
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                return;
            }
            e.preventDefault();
            const href = link.getAttribute('href') || detailUrl(link.getAttribute('data-po') || '');
            if (href && href !== '#') {
                window.open(href, '_blank', 'noopener,noreferrer');
            }
        });
        $('pscListTable')?.querySelectorAll('th[data-sort]').forEach((th) => {
            th.addEventListener('click', () => {
                const key = th.getAttribute('data-sort') || 'po';
                if (listSortKey === key) listSortDir = listSortDir === 'asc' ? 'desc' : 'asc';
                else {
                    listSortKey = key;
                    // Date: oldest first by default (priority approval)
                    listSortDir = key === 'date' ? 'asc' : (key === 'po' ? 'desc' : 'asc');
                }
                applyListFilter();
            });
        });

        $('pscHeaderForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            void openPo($('pscHdrPo')?.value || '');
        });
        $('pscHdrPo')?.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            void openPo($('pscHdrPo')?.value || '');
        });
        $('pscSapRevertBtn')?.addEventListener('click', () => void sapRevertPo());
        $('pscPortalRevertBtn')?.addEventListener('click', () => void portalRevertPo());
        $('pscExitingViewBtn')?.addEventListener('click', () => openExitingViewModal());
        $('pscExitingModalClose')?.addEventListener('click', closeExitingViewModal);
        $('pscExitingModalBackdrop')?.addEventListener('click', closeExitingViewModal);
        $('pscOverallSummaryBtn')?.addEventListener('click', () => openOverallSummaryModal());
        $('pscOverallSummaryClose')?.addEventListener('click', closeOverallSummaryModal);
        $('pscOverallSummaryBackdrop')?.addEventListener('click', closeOverallSummaryModal);
        $('pscOpenPdfBtn')?.addEventListener('click', () => openPdfTab());
        $('pscRemarksBtn')?.addEventListener('click', () => openWorkbenchAction('remarks'));
        $('pscChangeMapBtn')?.addEventListener('click', () => openActiveItemMapping());
        $('pscEsignBtn')?.addEventListener('click', () => openWorkbenchAction('esign'));
        $('pscSentBtn')?.addEventListener('click', () => openWorkbenchAction('sent'));

        $('pscAsideList')?.addEventListener('click', (e) => {
            const formulaBtn = e.target.closest('button.pcw-formula-cell[data-explain]');
            if (formulaBtn) {
                e.preventDefault();
                e.stopPropagation();
                const explainKey = formulaBtn.getAttribute('data-explain');
                const itemKey = formulaBtn.getAttribute('data-item-key') || '';
                const item = asideItems.find((x) => x.key === itemKey)
                    || asideItems.find((x) => x.key === activeItemKey);
                const base = item?.rows?.[0];
                if (!explainKey || !item || !base) return;
                // Prefer values shown on the aside card for the formula modal
                const row = {
                    ...base,
                    poitem: item.po_item || base.poitem,
                    po_item: item.po_item || base.po_item,
                    material: item.material || base.material,
                    mat_desc: item.name || base.mat_desc || base.material_desc,
                    material_desc: item.name || base.material_desc,
                    tot_poqty: item.po_qty,
                    po_qty: item.po_qty,
                    order_qty: item.po_qty,
                    ouom: item.uom || base.ouom,
                    porate: item.po_rate,
                    totvalue: item.net_price,
                    net_value: item.net_price,
                    net_price: item.po_rate,
                    po_currency: item.currency || base.po_currency,
                    currency: item.currency || base.currency,
                };
                if (item.key !== activeItemKey) {
                    selectItem(item.key, { openMap: false });
                }
                if (formulaBtn.classList.contains('is-active') && !$('pscFormulaPop')?.hidden) {
                    closeFormulaPop();
                    return;
                }
                openFormulaPop(explainKey, row, formulaBtn);
                return;
            }
            const card = e.target.closest('.pwv-aside-item[data-key]');
            if (!card) return;
            e.preventDefault();
            const key = card.getAttribute('data-key');
            const item = asideItems.find((x) => x.key === key);
            // Open mapping modal only for Mapping Required items
            selectItem(key, { openMap: !!(item && itemNeedsMap(item)) });
        });
        const bindMatchUi = () => {
            $('pscMatchClose')?.addEventListener('click', closeMatchPicker);
            $('pscMatchCancel')?.addEventListener('click', closeMatchPicker);
            $('pscMatchBackdrop')?.addEventListener('click', closeMatchPicker);
            $('pscMatchApply')?.addEventListener('click', () => void onMatchApply());
            $('pscMatchSearch')?.addEventListener('input', () => {
                matchPickKey = '';
                if ($('pscMatchApply')) $('pscMatchApply').disabled = true;
                renderMatchList();
            });
            $('pscMatchList')?.addEventListener('change', (e) => {
                const radio = e.target.closest('input[name="pscMatchPick"]');
                if (!radio) return;
                matchPickKey = radio.value;
                if ($('pscMatchApply')) $('pscMatchApply').disabled = !matchPickKey;
                $('pscMatchList')?.querySelectorAll('.pcw-match-option').forEach((el) => {
                    el.classList.toggle('is-active', el.getAttribute('data-key') === matchPickKey);
                });
            });
        };
        bindMatchUi();
        $('pscConfirmCancel')?.addEventListener('click', () => closeConfirmDialog(false));
        $('pscConfirmBackdrop')?.addEventListener('click', () => closeConfirmDialog(false));
        $('pscConfirmOk')?.addEventListener('click', () => closeConfirmDialog(true));
        document.addEventListener('keydown', (e) => {
            if ($('pscConfirmModal') && !$('pscConfirmModal').hidden) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeConfirmDialog(false);
                    return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    closeConfirmDialog(true);
                    return;
                }
            }
            if (e.key !== 'Escape') return;
            if ($('pscOverallSummaryModal') && !$('pscOverallSummaryModal').hidden) {
                closeOverallSummaryModal();
                return;
            }
            if ($('pscExitingModal') && !$('pscExitingModal').hidden) {
                closeExitingViewModal();
                return;
            }
            if ($('pscMatchPop')?.classList.contains('is-open')) {
                closeMatchPicker();
                return;
            }
            if ($('pscFormulaPop') && !$('pscFormulaPop').hidden) {
                closeFormulaPop();
            }
        });
        document.querySelectorAll('#pscDetail .pwv-tab').forEach((btn) => {
            btn.addEventListener('click', () => {
                closeFormulaPop();
                setTab(btn.getAttribute('data-tab'));
            });
        });
        const onExitingCellClick = (e) => {
            const btn = e.target.closest('button.pcw-formula-cell[data-explain]');
            if (!btn) return;
            e.preventDefault();
            e.stopPropagation();
            const key = btn.getAttribute('data-explain');
            const idx = Number(btn.getAttribute('data-idx'));
            const inModal = !!btn.closest('#pscExitingModal');
            let row = null;
            if (inModal) {
                row = modalExitingRows[idx]
                    || modalExitingRows[0]
                    || null;
            } else {
                const item = asideItems.find((x) => x.key === activeItemKey);
                row = item?.rows?.[idx] || item?.rows?.[0] || null;
            }
            if (!key) return;
            if (!row) {
                toast('No row data for this value');
                return;
            }
            if (btn.classList.contains('is-active') && !$('pscFormulaPop')?.hidden) {
                closeFormulaPop();
                return;
            }
            openFormulaPop(key, row, btn);
        };
        // Delegate on stable parents (modal body is re-rendered; listeners on body stay)
        ['pscSoBody', 'pscBomBody', 'pscCostBody', 'pscExitingBody', 'pscExitingModalBody', 'pscExitingModal'].forEach((id) => {
            $(id)?.addEventListener('click', onExitingCellClick);
        });
        $('pscMetricRow')?.addEventListener('click', (e) => {
            const card = e.target.closest('button.pwv-metric[data-metric]');
            if (!card) return;
            e.preventDefault();
            e.stopPropagation();
            const key = card.getAttribute('data-metric');
            const item = asideItems.find((x) => x.key === activeItemKey);
            if (!key || !item) {
                toast('Select a PO item first');
                return;
            }
            if (card.classList.contains('is-active') && !$('pscFormulaPop')?.hidden) {
                closeFormulaPop();
                return;
            }
            openMetricPop(key, item, card);
        });
        $('pscFormulaClose')?.addEventListener('click', closeFormulaPop);
        document.addEventListener('click', (e) => {
            if (suppressFormulaDocClose) return;
            const pop = $('pscFormulaPop');
            if (!pop || pop.hidden) return;
            if (e.target.closest('#pscFormulaPop')
                || e.target.closest('button.pcw-formula-cell')
                || e.target.closest('button.pwv-metric[data-metric]')) return;
            closeFormulaPop();
        });
        window.addEventListener('scroll', () => {
            if (formulaAnchor && !$('pscFormulaPop')?.hidden) positionFormulaPop(formulaAnchor);
        }, true);
        window.addEventListener('resize', () => {
            if (formulaAnchor && !$('pscFormulaPop')?.hidden) positionFormulaPop(formulaAnchor);
        });

        $('pscPassBtn')?.addEventListener('click', () => void passPo());
        bindExitingColumnUi();
        bindTabColumnUis();

        window.addEventListener('message', onExternalPoApproved);
        window.addEventListener('storage', (e) => {
            if ((e.key !== 'psc-po-approved' && e.key !== 'psc-po-signed') || !e.newValue) return;
            try {
                const data = JSON.parse(e.newValue);
                if (data?.type === 'psc-po-signed') refreshAfterPoSigned(data.po);
                else if (data?.type === 'psc-po-approved') refreshAfterPoApproved(data.po);
            } catch (_) { /* ignore */ }
        });
        try {
            if (typeof BroadcastChannel !== 'undefined') {
                const chApproved = new BroadcastChannel('psc-po-approved');
                chApproved.addEventListener('message', (e) => onExternalPoApproved({ data: e.data }));
                const chSigned = new BroadcastChannel('psc-po-signed');
                chSigned.addEventListener('message', (e) => onExternalPoApproved({ data: e.data }));
            }
        } catch (_) { /* ignore */ }

        window.addEventListener('popstate', () => {
            try {
                const u = new URL(window.location.href);
                const po = u.searchParams.get('po') || '';
                setMat(u.searchParams.get('mat_cat') || 'all');
                listBrand = String(u.searchParams.get('brand') || '').trim();
                if (po) void openPo(po);
                else if (u.searchParams.get('list') === '1' || listLoadedOnce) {
                    if (listLoadedOnce) {
                        showList();
                        renderListTable();
                    } else {
                        void fetchList({ page: 1, po: '' });
                    }
                } else {
                    listLoadedOnce = false;
                    showLookup();
                }
            } catch (_) {}
        });
    }

    function boot() {
        bind();
        setTab('exiting');
        let startMat = normalizeMat(cfg.startMat || 'all');
        let startList = false;
        let startPo = cfg.startPo || '';
        try {
            const u = new URL(window.location.href);
            if (u.searchParams.has('mat_cat')) {
                startMat = normalizeMat(u.searchParams.get('mat_cat'));
            }
            listBrand = String(u.searchParams.get('brand') || '').trim();
            startList = u.searchParams.get('list') === '1';
            // Prefer live ?po= so deep links always open detail even if data-attr missed
            const urlPo = digits(u.searchParams.get('po') || '');
            if (urlPo) startPo = urlPo;
        } catch (_) {}
        setMat(startMat);
        if (listBrand) syncHdrBrandUi(listBrand);
        if (startPo && $('pscPoInput')) $('pscPoInput').value = startPo;
        if (startPo) {
            void openPo(startPo);
        } else if (startList) {
            void fetchList({ page: 1, po: '' });
        } else {
            showLookup();
            setLoading(false);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    window.pocPoSaleCosting = {
        open: openPo,
        back: backToSearch,
        map: openMatchPicker,
        refreshAfterPoApproved,
        refreshAfterPoSigned,
    };
    window.pscOnPoApproved = refreshAfterPoApproved;
    window.pscOnPoSigned = refreshAfterPoSigned;
})();
    
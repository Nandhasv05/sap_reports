/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Existing View list — load list once, bulk-validate once into cache Map,
 *               row click uses cached validation (no second API call).
 */
(function () {
    'use strict';

    const page = document.getElementById('evlPage');
    const Cache = window.ExistingViewCache;
    if (!page || !Cache) return;

    const cfg = {
        listUrl: page.getAttribute('data-list-url') || 'posalecosting/data',
        validateBulkUrl: page.getAttribute('data-validate-bulk-url') || 'posalecosting/validate-bulk',
        exitingUrl: page.getAttribute('data-exiting-url') || 'existing-view/exiting',
        pdfUrl: page.getAttribute('data-pdf-url') || 'purchase-order/pdf',
    };

    const $ = (id) => document.getElementById(id);
    const esc = (v) => String(v ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const money = (n) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return '0.00';
        return x.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    const qty = (n) => {
        const x = Number(n);
        if (!Number.isFinite(x)) return '0';
        return x.toLocaleString('en-IN');
    };
    const fmtDate = (raw) => {
        const s = String(raw || '').trim();
        if (!s) return '—';
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) {
            const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
            return `${m[3]}-${months[Number(m[2]) - 1]}-${m[1]}`;
        }
        return s;
    };
    const dash = (v) => {
        const s = String(v ?? '').trim();
        return s ? esc(s) : '—';
    };

    // In-memory list (DSA: array + filter; status from Hash Map cache)
    let allRows = [];
    let filtered = [];
    let pageNo = 1;
    const pageSize = 10;
    let pageCount = 1;
    let serverTotal = 0;
    let fetching = false;
    let validating = false;
    let matCat = 'all';
    let poFilter = '';
    let quickQ = '';
    let statusFilter = '';
    let bootDone = false;

    function statusKey(st) {
        const s = String(st || '').toUpperCase().replace(/\s+/g, '_');
        if (s.includes('VALID') || s === 'PASS' || s === 'PASSED') return 'PASSED';
        if (s.includes('MAP') || s.includes('MISSING') || s.includes('UNMATCH')) return 'MAPPING_REQUIRED';
        if (s.includes('REVIEW') || s.includes('NEED')) return 'NEED_TO_REVIEW';
        return 'PENDING';
    }

    function pctLabel(n, total) {
        if (!total) return '0%';
        return `${Math.round((n / total) * 100)}%`;
    }

    function selectedMat() {
        const lk = $('evlLkMat');
        if (lk && String(lk.value || '')) return String(lk.value);
        const el = page.querySelector('input[name="evl_mat"]:checked');
        return el ? String(el.value || 'all') : 'all';
    }

    function parseBrandCodes(raw) {
        return String(raw || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    function hdrBrandCheckboxes() {
        return Array.from(document.querySelectorAll('#evlHdrBrandDropdown .po-multi-checkbox'));
    }

    function currentBrand() {
        return String($('evlHdrBrand')?.value || $('evlLkBrand')?.value || page.getAttribute('data-brand') || '').trim();
    }

    function updateHdrBrandTriggerUI(codes) {
        const labelEl = $('evlHdrBrandLabel');
        const badgeEl = $('evlHdrBrandBadge');
        const list = Array.isArray(codes) ? codes : parseBrandCodes(codes);
        if (!list.length) {
            if (labelEl) labelEl.textContent = 'All Brands';
            if (badgeEl) { badgeEl.style.display = 'none'; badgeEl.textContent = '0'; }
            return;
        }
        if (list.length === 1) {
            const cb = hdrBrandCheckboxes().find((c) => c.value === list[0]);
            const name = cb?.closest('.po-multi-item')?.querySelector('.po-multi-item-name')?.textContent || list[0];
            if (labelEl) labelEl.textContent = name;
            if (badgeEl) { badgeEl.style.display = 'inline-flex'; badgeEl.textContent = '1'; }
            return;
        }
        if (labelEl) labelEl.textContent = `${list.length} Brands Selected`;
        if (badgeEl) { badgeEl.style.display = 'inline-flex'; badgeEl.textContent = String(list.length); }
    }

    /** @param {string|string[]} codesOrCsv comma CSV or array of brand codes; empty = All Brands */
    function setBrand(codesOrCsv, _label) {
        const codes = Array.isArray(codesOrCsv) ? codesOrCsv.map(String).map((s) => s.trim()).filter(Boolean) : parseBrandCodes(codesOrCsv);
        const val = codes.join(',');
        if ($('evlHdrBrand')) $('evlHdrBrand').value = val;
        if ($('evlLkBrand')) $('evlLkBrand').value = val;
        page.setAttribute('data-brand', val);
        hdrBrandCheckboxes().forEach((cb) => {
            cb.checked = codes.includes(cb.value);
            cb.closest('.po-multi-item')?.classList.toggle('is-checked', cb.checked);
        });
        const info = $('evlHdrBrandCountInfo');
        const all = hdrBrandCheckboxes();
        if (info) info.textContent = `${codes.length} of ${all.length} selected`;
        updateHdrBrandTriggerUI(codes);
        if ($('evlLkBrandLabel')) {
            if (!codes.length) $('evlLkBrandLabel').textContent = 'All Brands';
            else if (codes.length === 1) {
                const opt = document.querySelector(`#evlLkBrandMenu .evl-lk-dd-opt[data-code="${CSS.escape(codes[0])}"]`);
                $('evlLkBrandLabel').textContent = opt?.textContent?.trim() || codes[0];
            } else {
                $('evlLkBrandLabel').textContent = `${codes.length} Brands Selected`;
            }
        }
        page.querySelectorAll('#evlLkBrandMenu .evl-lk-dd-opt').forEach((opt) => {
            const code = String(opt.getAttribute('data-code') || '');
            const on = codes.length === 0 ? code === '' : codes.includes(code);
            opt.classList.toggle('is-on', on);
            opt.classList.toggle('is-checked', on);
        });
    }

    function showLookup() {
        page.classList.add('is-evl-lookup');
        page.classList.remove('is-evl-list', 'is-psc-list');
        if ($('evlLookup')) $('evlLookup').hidden = false;
        if ($('evlListPanel')) $('evlListPanel').hidden = true;
        if ($('evlFilters')) $('evlFilters').hidden = true;
        try {
            const u = new URL(window.location.href);
            u.searchParams.delete('list');
            history.replaceState({}, '', u.pathname + u.search);
        } catch (_) { /* ignore */ }
    }

    function showList() {
        page.classList.remove('is-evl-lookup');
        page.classList.add('is-evl-list', 'is-psc-list');
        if ($('evlLookup')) $('evlLookup').hidden = true;
        if ($('evlListPanel')) $('evlListPanel').hidden = false;
        if ($('evlFilters')) $('evlFilters').hidden = false;
        // Sync header mat radios with lookup
        const mat = selectedMat();
        page.querySelectorAll('input[name="evl_mat"]').forEach((el) => {
            el.checked = el.value === mat;
        });
        // Keep brand in sync between lookup + header (CSV multi-select)
        setBrand(currentBrand());
        try {
            const u = new URL(window.location.href);
            u.searchParams.set('list', '1');
            history.replaceState({}, '', u.pathname + u.search);
        } catch (_) { /* ignore */ }
    }

    function exitingHref(po) {
        const u = new URL(cfg.exitingUrl, window.location.origin);
        u.searchParams.set('po', Cache.digits(po));
        const mat = selectedMat();
        if (mat && mat !== 'all') u.searchParams.set('mat_cat', mat);
        return u.pathname + u.search;
    }

    function statusBadge(st, po) {
        const key = statusKey(st);
        let cls = 'is-pending';
        let icon = 'schedule';
        let label = 'Pending';
        if (key === 'PASSED') {
            cls = 'is-pass';
            icon = 'check_circle';
            label = 'Valid';
        } else if (key === 'NEED_TO_REVIEW') {
            cls = 'is-review';
            icon = 'rate_review';
            label = 'Need to Review';
        } else if (key === 'MAPPING_REQUIRED') {
            cls = 'is-mapping';
            icon = 'error';
            label = 'Mapping Required';
        }
        return `<button type="button" class="psc-status-badge ${cls}" data-status-po="${esc(Cache.digits(po))}" title="Show status reason" aria-label="${esc(label)}. Show status reason">
            <span class="material-icons-round" aria-hidden="true">${icon}</span>
            <em>${esc(label)}</em>
        </button>`;
    }

    function matBadge(label) {
        const raw = String(label || '').trim();
        if (!raw || raw === '—') {
            return '<span class="psc-mat-badge is-empty"><em>—</em></span>';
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

    function actionCells(r) {
        const po = esc(r.purchase_order);
        const pdfHref = `${cfg.pdfUrl}?po=${encodeURIComponent(r.purchase_order)}`;
        return `<td class="psc-act-cell"><a class="pcb-pdf-btn" href="${esc(pdfHref)}" target="_blank" rel="noopener" data-po="${po}" title="View PO PDF">
                <span class="material-icons-round">picture_as_pdf</span> View PDF
            </a></td>`;
    }

    function normalizeRow(r) {
        const po = Cache.digits(r.purchase_order || r.po || r.pono || '');
        const items = Number(r.items_count || r.items || 0) || 0;
        const counts = Cache.getCounts(po);
        let status = counts?.status || r.validation_status || r.status_label || r.status || 'Pending';
        let passed = 0;
        let unmatched = 0;
        let pending = items || 1;
        if (counts) {
            passed = counts.passed;
            unmatched = counts.unmatched;
            pending = counts.pending;
            status = counts.status;
        }
        return {
            purchase_order: po,
            po_date: r.po_date || r.date || '',
            brand_name: r.brand_name || r.brand || '',
            supplier: r.supplier || r.vendor_code || '',
            supplier_full_name: r.supplier_full_name || r.vendor_name || r.supplier_name || '',
            items_count: items,
            totvalue: Number(r.totvalue ?? r.total_value ?? r.net_value ?? 0) || 0,
            _mat_label: r.material_category || r.mat_cat_label || r.mat_cat || r.category || '—',
            _validation_status: status,
            _passed: passed,
            _exceptions: unmatched,
            _pending: pending,
        };
    }

    function syncStatusesFromCache() {
        allRows.forEach((r) => {
            const counts = Cache.getCounts(r.purchase_order);
            if (!counts) return;
            r._validation_status = counts.status;
            r._passed = counts.passed;
            r._exceptions = counts.unmatched;
            r._pending = counts.pending;
        });
    }

    function applyFilter() {
        const q = quickQ.trim().toLowerCase();
        filtered = allRows.filter((r) => {
            if (statusFilter) {
                if (statusKey(r._validation_status) !== statusFilter) return false;
            }
            if (!q) return true;
            const hay = [
                r.purchase_order, r.brand_name, r.supplier, r.supplier_full_name,
            ].join(' ').toLowerCase();
            return hay.includes(q);
        });
        pageCount = Math.max(1, Math.ceil(filtered.length / pageSize) || 1);
        if (pageNo > pageCount) pageNo = pageCount;
        render();
    }

    function setStatusFilter(next) {
        statusFilter = String(next || '');
        page.querySelectorAll('#evlKpis .pcb-kpi.is-filter').forEach((el) => {
            el.classList.toggle('is-active-filter', (el.getAttribute('data-status-filter') || '') === statusFilter);
        });
        page.querySelectorAll('#evlStatusFilter .psc-status-seg-btn').forEach((el) => {
            el.classList.toggle('is-on', (el.getAttribute('data-status-filter') || '') === statusFilter);
        });
        pageNo = 1;
        applyFilter();
    }

    function pageSlice() {
        const start = (pageNo - 1) * pageSize;
        return filtered.slice(start, start + pageSize);
    }

    function fillKpis() {
        const base = allRows;
        let valid = 0;
        let review = 0;
        let map = 0;
        let value = 0;
        base.forEach((r) => {
            value += Number(r.totvalue) || 0;
            const key = statusKey(r._validation_status);
            if (key === 'PASSED') valid += 1;
            else if (key === 'MAPPING_REQUIRED') map += 1;
            else if (key === 'NEED_TO_REVIEW') review += 1;
        });
        const total = serverTotal || base.length;
        if ($('evlKpiTotal')) $('evlKpiTotal').textContent = qty(total);
        if ($('evlKpiValid')) $('evlKpiValid').textContent = qty(valid);
        if ($('evlKpiReview')) $('evlKpiReview').textContent = qty(review);
        if ($('evlKpiMap')) $('evlKpiMap').textContent = qty(map);
        if ($('evlKpiValue')) $('evlKpiValue').textContent = money(value);
        if ($('evlKpiValidPct')) $('evlKpiValidPct').textContent = `Valid (${pctLabel(valid, total)})`;
        if ($('evlKpiReviewPct')) $('evlKpiReviewPct').textContent = `Need to Review (${pctLabel(review, total)})`;
        if ($('evlKpiMapPct')) $('evlKpiMapPct').textContent = `Mapping Required (${pctLabel(map, total)})`;
    }

    /** Full-page loading overlay (shown while the list loads / POs validate). */
    function setBusy(on, title, sub, pct) {
        const ov = $('evlBusy');
        if (!ov) return;
        ov.hidden = !on;
        document.body.classList.toggle('evl-is-busy', !!on);
        if (!on) return;
        if ($('evlBusyTitle') && title) $('evlBusyTitle').textContent = title;
        if ($('evlBusySub')) $('evlBusySub').textContent = sub || '';
        const bar = $('evlBusyBar');
        if (bar) {
            bar.parentElement.hidden = pct == null;
            if (pct != null) bar.style.width = Math.max(4, Math.min(100, pct)) + '%';
        }
    }

    function setRuntime(text, pct) {
        page.setAttribute('data-runtime', text || '');
        const wrap = $('evlRuntime');
        const label = $('evlRuntimeText');
        if (wrap) wrap.hidden = !text;
        if (label) label.textContent = text || 'Validating…';
        // Inline banner only — never re-open the full-page busy modal after the list is visible
        const bar = $('evlBusyBar');
        if (bar && text && pct != null) {
            bar.parentElement.hidden = false;
            bar.style.width = Math.max(4, Math.min(100, pct)) + '%';
        }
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

    function render() {
        hideStatusTip();
        const tbody = $('evlBody');
        if (!tbody) return;
        const list = pageSlice();
        const start = (pageNo - 1) * pageSize;
        let footItems = 0;
        let footPassed = 0;
        let footUnmatched = 0;
        let footPending = 0;
        let footValue = 0;
        filtered.forEach((r) => {
            footItems += Number(r.items_count) || 0;
            footPassed += Number(r._passed) || 0;
            footUnmatched += Number(r._exceptions) || 0;
            footPending += Number(r._pending) || 0;
            footValue += Number(r.totvalue) || 0;
        });
        if (!filtered.length) {
            tbody.innerHTML = '<tr class="pcb-empty"><td colspan="14">No purchase orders match the filters.</td></tr>';
        } else {
            tbody.innerHTML = list.map((r, i) => {
                const items = Number(r.items_count) || 0;
                const passed = Number(r._passed) || 0;
                const unmatched = Number(r._exceptions) || 0;
                const pending = Number(r._pending) || 0;
                const amt = Number(r.totvalue) || 0;
                return `<tr class="pcb-row" data-po="${esc(r.purchase_order)}">
                    <td class="num">${start + i + 1}</td>
                    <td>${statusBadge(r._validation_status, r.purchase_order)}</td>
                    <td><a class="pcb-po-link" href="${esc(exitingHref(r.purchase_order))}"
                           data-po="${esc(r.purchase_order)}" target="_blank" rel="noopener noreferrer"
                           title="Open Exiting view in new tab">${esc(r.purchase_order)}</a></td>
                    <td>${esc(fmtDate(r.po_date))}</td>
                    <td>${matBadge(r._mat_label)}</td>
                    <td>${dash(r.brand_name)}</td>
                    <td class="num">${qty(items)}</td>
                    <td class="psc-vendor-name" title="${esc(r.supplier_full_name)}">${dash(r.supplier_full_name)}</td>
                    <td>${dash(r.supplier)}</td>
                    <td class="num">${qty(passed)}</td>
                    <td class="num">${qty(unmatched)}</td>
                    <td class="num">${qty(pending)}</td>
                    <td class="num"><span class="pcb-inr-val">${money(amt)}</span></td>
                    ${actionCells(r)}
                </tr>`;
            }).join('');
        }

        const foot = $('evlFoot');
        if (foot) {
            foot.hidden = !filtered.length;
            if ($('evlFootItems')) $('evlFootItems').textContent = filtered.length ? qty(footItems) : '—';
            if ($('evlFootPassed')) $('evlFootPassed').textContent = filtered.length ? qty(footPassed) : '—';
            if ($('evlFootUnmatched')) $('evlFootUnmatched').textContent = filtered.length ? qty(footUnmatched) : '—';
            if ($('evlFootPending')) $('evlFootPending').textContent = filtered.length ? qty(footPending) : '—';
            if ($('evlFootValue')) $('evlFootValue').textContent = filtered.length ? money(footValue) : '—';
        }

        fillKpis();
        if ($('evlCount')) {
            $('evlCount').textContent = `${filtered.length} of ${serverTotal || allRows.length}`;
        }
        if ($('evlPager')) {
            $('evlPager').hidden = false;
            if ($('evlPageInfo')) {
                $('evlPageInfo').textContent = `Page ${pageNo} of ${pageCount} · ${pageSize} per page`;
            }
            if ($('evlPrev')) $('evlPrev').disabled = pageNo <= 1 || fetching;
            if ($('evlNext')) $('evlNext').disabled = pageNo >= pageCount || fetching;
        }
    }

    function exportExcel() {
        const rows = filtered.length ? filtered : allRows;
        const headers = [
            'S.No', 'Status', 'PO Number', 'PO Date', 'Material', 'Brand Name', 'Items',
            'Vendor Name', 'Vendor Code', 'Passed', 'Unmatched', 'Pending', 'Total PO INR Value',
        ];
        const lines = [headers.join(',')];
        rows.forEach((r, i) => {
            const cells = [
                i + 1,
                statusKey(r._validation_status),
                r.purchase_order,
                fmtDate(r.po_date),
                r._mat_label,
                r.brand_name,
                r.items_count,
                `"${String(r.supplier_full_name || '').replace(/"/g, '""')}"`,
                r.supplier,
                r._passed,
                r._exceptions,
                r._pending,
                Number(r.totvalue || 0).toFixed(2),
            ];
            lines.push(cells.join(','));
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `existing-view-pos-${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    async function validateChunk(pos, mat) {
        const res = await fetch(cfg.validateBulkUrl, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
            credentials: 'same-origin',
            cache: 'no-store',
            body: JSON.stringify({ pos, mat_cat: mat, mode: 'validated' }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.success === false) {
            throw new Error(json?.message || json?.error || 'Bulk validation failed');
        }
        const results = json.data?.results && typeof json.data.results === 'object'
            ? json.data.results
            : {};
        Cache.setValidateMany(results);
        return results;
    }

    /** Prefer POs on the visible page so badges fill first, then the rest. */
    function prioritizeVisiblePos(need) {
        const visible = new Set(
            pageSlice().map((r) => Cache.digits(r.purchase_order)).filter(Boolean)
        );
        const first = [];
        const rest = [];
        need.forEach((po) => (visible.has(po) ? first : rest).push(po));
        return first.concat(rest);
    }

    /** Validate missing POs in the background — list stays interactive (no full-page modal). */
    async function validateAllOnce(posList) {
        const need = prioritizeVisiblePos([...new Set(
            (posList || [])
                .map((p) => Cache.digits(p))
                .filter((po) => po && !Cache.hasValidate(po))
        )]);
        if (!need.length) {
            syncStatusesFromCache();
            applyFilter();
            return;
        }
        validating = true;
        // List is already shown — keep the page usable; only the inline runtime banner updates
        setBusy(false);
        setRuntime(`Validating ${need.length} PO(s)…`, 0);
        const mat = selectedMat();
        // Smaller chunks so each HTTP call finishes sooner and the UI can paint between waves
        const batches = Cache.chunk(need, 8);
        let doneN = 0;
        try {
            const concurrency = 2;
            for (let i = 0; i < batches.length; i += concurrency) {
                const wave = batches.slice(i, i + concurrency);
                await Promise.all(wave.map((batch) => validateChunk(batch, mat).catch(() => ({}))));
                doneN = Math.min(need.length, doneN + wave.reduce((n, b) => n + b.length, 0));
                syncStatusesFromCache();
                applyFilter();
                setRuntime(`Validated ${doneN} / ${need.length}…`, (doneN / need.length) * 100);
                await yieldToUi();
            }
        } catch (err) {
            console.warn(err);
        } finally {
            validating = false;
            setRuntime('');
            syncStatusesFromCache();
            applyFilter();
        }
    }

    async function fetchList(opts = {}) {
        if (fetching) return;
        const force = !!opts.force;
        matCat = selectedMat();
        poFilter = Cache.digits(opts.po != null ? opts.po : ($('evlPoSearch')?.value || '')).slice(0, 10);

        // Reuse in-session list cache when same filters (no API) — only on soft nav
        if (!force && !poFilter && bootDone) {
            const cached = Cache.getListCache();
            if (cached && cached.matCat === matCat && Array.isArray(cached.rows) && cached.rows.length) {
                allRows = cached.rows.map((r) => normalizeRow(r));
                serverTotal = cached.serverTotal || allRows.length;
                syncStatusesFromCache();
                applyFilter();
                const allPos = cached.allPos || allRows.map((r) => r.purchase_order);
                void validateAllOnce(allPos);
                return;
            }
        }

        fetching = true;
        setBusy(true, 'Loading purchase orders', 'Fetching the PO list…', null);
        pageNo = 1;
        showList();
        if ($('evlBody')) {
            $('evlBody').innerHTML = '<tr class="pcb-empty"><td colspan="14">Loading purchase orders…</td></tr>';
        }
        if ($('evlFoot')) $('evlFoot').hidden = true;
        try {
            if (window.evolvLoader?.hide) window.evolvLoader.hide();
        } catch (_) { /* ignore */ }

        try {
            // Pull a large page so ~60 POs load in one list API call
            const params = new URLSearchParams({
                list: '1',
                mat_cat: matCat,
                page: '1',
                page_size: '100',
                _: String(Date.now()),
            });
            if (poFilter) params.set('po', poFilter);
            const brand = String(opts.brand != null ? opts.brand : currentBrand()).trim();
            if (brand) params.set('brand', brand);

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
            serverTotal = Number(data.total || records.length) || 0;
            allRows = records.map(normalizeRow);
            const allPos = Array.isArray(data.all_purchase_orders) && data.all_purchase_orders.length
                ? data.all_purchase_orders.map((p) => Cache.digits(p)).filter(Boolean)
                : allRows.map((r) => r.purchase_order);

            Cache.setListCache({
                rows: allRows,
                matCat,
                allPos,
                serverTotal,
                fetchedAt: Date.now(),
            });

            bootDone = true;
            quickQ = String($('evlQuickSearch')?.value || '');
            showList();
            syncStatusesFromCache();
            applyFilter();
            // Show rows as soon as the list API returns; validate badges in the background
            fetching = false;
            setBusy(false);
            void validateAllOnce(allPos);
        } catch (err) {
            allRows = [];
            filtered = [];
            serverTotal = 0;
            pageCount = 1;
            showList();
            render();
            if ($('evlBody')) {
                $('evlBody').innerHTML = `<tr class="pcb-empty"><td colspan="14">${esc(err.message || 'Unable to load')}</td></tr>`;
            }
        } finally {
            fetching = false;
            setBusy(false);
            try {
                if (window.evolvLoader?.hide) window.evolvLoader.hide();
            } catch (_) { /* ignore */ }
        }
    }

    function openExiting(po) {
        const clean = Cache.digits(po);
        if (!clean) return;
        // Exiting view in a new tab (Classic list stays open)
        window.open(exitingHref(clean), '_blank', 'noopener,noreferrer');
    }

    function bindLookup() {
        page.querySelectorAll('.evl-lk-mat-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                page.querySelectorAll('.evl-lk-mat-btn').forEach((b) => {
                    b.classList.toggle('on', b === btn);
                    b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
                });
                if ($('evlLkMat')) $('evlLkMat').value = btn.getAttribute('data-mat') || 'all';
            });
        });

        const brandBtn = $('evlLkBrandBtn');
        const brandMenu = $('evlLkBrandMenu');
        brandBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            if (!brandMenu) return;
            brandMenu.hidden = !brandMenu.hidden;
            brandBtn.setAttribute('aria-expanded', brandMenu.hidden ? 'false' : 'true');
        });
        brandMenu?.addEventListener('click', (e) => {
            const opt = e.target.closest('.evl-lk-dd-opt');
            if (!opt) return;
            setBrand(opt.getAttribute('data-code') || '', opt.textContent.trim() || 'All Brands');
            brandMenu.hidden = true;
            brandBtn?.setAttribute('aria-expanded', 'false');
        });
        document.addEventListener('click', (e) => {
            const wrap = $('evlLkBrandWrap');
            if (!wrap || !brandMenu || brandMenu.hidden) return;
            if (!wrap.contains(e.target)) {
                brandMenu.hidden = true;
                brandBtn?.setAttribute('aria-expanded', 'false');
            }
        });

        $('evlLookupForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const err = $('evlLookupError');
            if (err) err.hidden = true;
            const po = Cache.digits($('evlLkPo')?.value || '');
            const brand = String($('evlLkBrand')?.value || '').trim();
            const brandLabel = $('evlLkBrandLabel')?.textContent || 'All Brands';
            matCat = selectedMat();
            if ($('evlPoSearch')) $('evlPoSearch').value = po;
            setBrand(brand, brandLabel);
            void fetchList({ force: true, po, brand });
        });
    }

    function bindHeaderBrand() {
        const wrap = $('evlHdrBrandDropdown');
        const trigger = $('evlHdrBrandTrigger');
        const menu = $('evlHdrBrandMenu');
        const list = $('evlHdrBrandList');
        const search = $('evlHdrBrandSearch');
        const clear = $('evlHdrBrandSearchClear');
        const selectAllBtn = $('evlHdrBrandSelectAll');
        const clearAllBtn = $('evlHdrBrandClearAll');
        const applyBtn = $('evlHdrBrandApply');
        const cancelBtn = $('evlHdrBrandCancel');
        const countInfo = $('evlHdrBrandCountInfo');
        if (!wrap || !trigger || !menu || !list) return;

        const items = () => Array.from(list.querySelectorAll('.po-multi-item'));
        const checkboxes = () => hdrBrandCheckboxes();
        let initialChecked = [];

        const updateCountInfo = () => {
            const cbs = checkboxes();
            const n = cbs.filter((c) => c.checked).length;
            if (countInfo) countInfo.textContent = `${n} of ${cbs.length} selected`;
            items().forEach((item) => {
                const cb = item.querySelector('.po-multi-checkbox');
                item.classList.toggle('is-checked', !!cb?.checked);
            });
        };

        const filterList = (q) => {
            const query = String(q || '').trim().toLowerCase();
            if (clear) clear.style.display = query ? 'flex' : 'none';
            items().forEach((item) => {
                const code = (item.getAttribute('data-code') || '').toLowerCase();
                const name = (item.getAttribute('data-name') || '').toLowerCase();
                item.style.display = (!query || code.includes(query) || name.includes(query)) ? 'flex' : 'none';
            });
        };

        const openDropdown = (open) => {
            wrap.classList.toggle('is-open', open);
            trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) {
                initialChecked = checkboxes().filter((c) => c.checked).map((c) => c.value);
                if (search) {
                    search.value = '';
                    filterList('');
                    setTimeout(() => search.focus(), 60);
                }
                updateCountInfo();
            }
        };

        const restoreInitial = () => {
            checkboxes().forEach((c) => { c.checked = initialChecked.includes(c.value); });
            updateCountInfo();
        };

        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openDropdown(!wrap.classList.contains('is-open'));
        });
        menu.addEventListener('click', (e) => e.stopPropagation());
        checkboxes().forEach((cb) => cb.addEventListener('change', updateCountInfo));
        search?.addEventListener('input', () => filterList(search.value));
        clear?.addEventListener('click', () => {
            if (search) search.value = '';
            filterList('');
            search?.focus();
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
            const oldVal = String($('evlHdrBrand')?.value || '');
            setBrand(selected);
            openDropdown(false);
            if (val !== oldVal && page.classList.contains('is-evl-list')) {
                void fetchList({ force: true, page: 1, brand: val, po: Cache.digits($('evlPoSearch')?.value || '') });
            }
        });
        document.addEventListener('click', (e) => {
            if (wrap.classList.contains('is-open') && !wrap.contains(e.target)) {
                restoreInitial();
                openDropdown(false);
            }
        });
    }

    function bind() {
        bindLookup();
        bindHeaderBrand();
        $('evlFilters')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const brand = currentBrand();
            void fetchList({ force: true, page: 1, brand, po: Cache.digits($('evlPoSearch')?.value || '') });
        });
        page.querySelectorAll('input[name="evl_mat"]').forEach((el) => {
            el.addEventListener('change', () => {
                if ($('evlLkMat')) $('evlLkMat').value = el.value;
                void fetchList({ force: true, brand: currentBrand() });
            });
        });
        $('evlBackLookupBtn')?.addEventListener('click', () => showLookup());
        $('evlQuickSearch')?.addEventListener('input', () => {
            quickQ = String($('evlQuickSearch').value || '');
            pageNo = 1;
            applyFilter();
        });
        $('evlExcelBtn')?.addEventListener('click', () => exportExcel());
        page.querySelectorAll('#evlKpis .pcb-kpi.is-filter').forEach((el) => {
            const go = () => setStatusFilter(el.getAttribute('data-status-filter') || '');
            el.addEventListener('click', go);
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    go();
                }
            });
        });
        page.querySelectorAll('#evlStatusFilter .psc-status-seg-btn').forEach((el) => {
            el.addEventListener('click', () => {
                setStatusFilter(el.getAttribute('data-status-filter') || '');
            });
        });
        $('evlPrev')?.addEventListener('click', () => {
            if (pageNo <= 1) return;
            pageNo -= 1;
            render();
        });
        $('evlNext')?.addEventListener('click', () => {
            if (pageNo >= pageCount) return;
            pageNo += 1;
            render();
        });
        $('evlBody')?.addEventListener('click', (e) => {
            const pdf = e.target.closest('a.pcb-pdf-btn');
            if (pdf) return;
            const statusBtn = e.target.closest('button.psc-status-badge[data-status-po]');
            if (statusBtn) {
                e.preventDefault();
                e.stopPropagation();
                hideStatusTip();
                openStatusReason(statusBtn.getAttribute('data-status-po'));
                return;
            }
            // PO number link uses target="_blank" — let the browser open Exiting in a new tab
            if (e.target.closest('a.pcb-po-link')) return;
        });
        bindStatusReason();
    }

    function statusInfo(po) {
        if (typeof Cache.poStatusReason === 'function') return Cache.poStatusReason(po);
        return {
            title: 'Status',
            key: 'pending',
            reason: 'Status reason is not available yet.',
            hover: 'Status reason is not available yet.',
            checks: [],
            rows: [],
        };
    }

    function hideStatusTip() {
        const tip = $('evlStatusTip');
        if (tip) tip.hidden = true;
    }

    function showStatusTip(btn) {
        const tip = $('evlStatusTip');
        if (!tip || !btn) return;
        const info = statusInfo(btn.getAttribute('data-status-po'));
        const lines = [info.hover || info.reason || info.title];
        (info.rows || []).slice(0, 4).forEach((row) => {
            const short = String(row.reason || '')
                .replace(/^Need to Review because /i, '')
                .replace(/^Mapping Required because /i, '')
                .replace(/^Valid because /i, '');
            const label = String(row.label || '').split(' · ').slice(0, 2).join(' · ');
            lines.push(`${label}: ${short.split('. ')[0].replace(/\.$/, '')}.`);
        });
        if ((info.rows || []).length > 4) {
            lines.push(`And ${qty((info.rows || []).length - 4)} more.`);
        }
        lines.push('Click the status for the full reason.');
        tip.textContent = '';
        const strong = document.createElement('strong');
        strong.textContent = info.title || 'Status reason';
        tip.appendChild(strong);
        lines.forEach((line) => {
            const p = document.createElement('span');
            p.textContent = line;
            tip.appendChild(p);
        });
        tip.hidden = false;
        const rect = btn.getBoundingClientRect();
        const tipRect = tip.getBoundingClientRect();
        let left = rect.left;
        let top = rect.bottom + 8;
        if (left + tipRect.width > window.innerWidth - 8) left = window.innerWidth - tipRect.width - 8;
        if (left < 8) left = 8;
        if (top + tipRect.height > window.innerHeight - 8) top = rect.top - tipRect.height - 8;
        if (top < 8) top = 8;
        tip.style.left = `${Math.round(left)}px`;
        tip.style.top = `${Math.round(top)}px`;
    }

    function closeStatusReason() {
        const modal = $('evlStatusModal');
        if (modal) modal.hidden = true;
    }

    function openStatusReason(po) {
        const modal = $('evlStatusModal');
        if (!modal) return;
        const info = statusInfo(po);
        const badge = $('evlStatusBadge');
        if (badge) {
            badge.textContent = info.title || 'Status';
            badge.className = `psc-status-badge ${info.key === 'ok' ? 'is-pass' : (info.key === 'mapping' ? 'is-mapping' : (info.key === 'review' ? 'is-review' : 'is-pending'))}`;
        }
        if ($('evlStatusPo')) $('evlStatusPo').textContent = po ? `PO ${Cache.digits(po)}` : '';
        if ($('evlStatusReason')) $('evlStatusReason').textContent = info.reason || '';
        modal.classList.toggle('is-valid', info.key === 'ok');
        modal.classList.toggle('is-review', info.key === 'review');
        modal.classList.toggle('is-mapping', info.key === 'mapping');
        const checks = $('evlStatusChecks');
        if (checks) {
            checks.innerHTML = (info.checks || []).map((item) => (
                `<div class="evl-status-check ${item.pass ? 'is-pass' : 'is-fail'}">
                    <span class="evl-status-mark" aria-hidden="true">${item.pass ? '✓' : '!'}</span>
                    <span class="evl-status-copy">
                        <strong>${esc(item.label)}</strong>
                        <span>${esc(item.detail)}</span>
                    </span>
                    <span class="evl-status-result">${item.pass ? 'Pass' : 'Fail'}</span>
                </div>`
            )).join('');
        }
        const rows = $('evlStatusRows');
        if (rows) {
            const list = info.rows || [];
            rows.hidden = !list.length;
            rows.innerHTML = list.map((row) => (
                `<article class="evl-status-row">
                    <strong>${esc(row.label)}</strong>
                    <em>${esc(row.status)}</em>
                    <p>${esc(row.reason)}</p>
                </article>`
            )).join('');
        }
        modal.hidden = false;
    }

    function bindStatusReason() {
        const body = $('evlBody');
        const modal = $('evlStatusModal');
        if (body && !body._statusTipBound) {
            body._statusTipBound = true;
            body.addEventListener('mouseover', (e) => {
                const btn = e.target.closest('button.psc-status-badge[data-status-po]');
                if (!btn || !body.contains(btn)) return;
                showStatusTip(btn);
            });
            body.addEventListener('mouseout', (e) => {
                const btn = e.target.closest('button.psc-status-badge[data-status-po]');
                if (!btn) return;
                if (e.relatedTarget && btn.contains(e.relatedTarget)) return;
                hideStatusTip();
            });
            body.addEventListener('focusin', (e) => {
                const btn = e.target.closest('button.psc-status-badge[data-status-po]');
                if (btn) showStatusTip(btn);
            });
            body.addEventListener('focusout', () => hideStatusTip());
        }
        document.querySelector('.pcb-table-scrollx')?.addEventListener('scroll', hideStatusTip, { passive: true });
        window.addEventListener('scroll', hideStatusTip, { passive: true });
        if (!modal || modal._bound) return;
        modal._bound = true;
        modal.addEventListener('click', (e) => {
            if (e.target.closest('[data-status-close]')) closeStatusReason();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal && !modal.hidden) closeStatusReason();
        });
    }

    bind();
    // First screen = Find POs lookup — no API until user clicks Find POs
    // ?list=1 restores list (e.g. Back from Exiting / after Pass→Approve) using cache when possible
    // ?refresh=1 forces a fresh list API (approved PO must leave the grid)
    try {
        const u = new URL(window.location.href);
        const wantRefresh = u.searchParams.get('refresh') === '1';
        const approvedPo = Cache.digits(u.searchParams.get('approved') || '');
        if (wantRefresh) Cache.clearAll();
        if (u.searchParams.get('list') === '1' || page.getAttribute('data-start-list') === '1') {
            const cached = !wantRefresh ? Cache.getListCache() : null;
            if (cached && Array.isArray(cached.rows) && cached.rows.length) {
                allRows = cached.rows.map((r) => normalizeRow(r));
                serverTotal = cached.serverTotal || allRows.length;
                matCat = cached.matCat || 'all';
                if ($('evlLkMat')) $('evlLkMat').value = matCat;
                bootDone = true;
                showList();
                syncStatusesFromCache();
                applyFilter();
                const allPos = cached.allPos || allRows.map((r) => r.purchase_order);
                void validateAllOnce(allPos);
            } else {
                void fetchList({ force: true, page: 1 });
            }
            if (approvedPo) {
                window.setTimeout(() => {
                    try {
                        const el = document.createElement('div');
                        el.className = 'pcw-toast is-ok';
                        el.textContent = `PO ${approvedPo} approved`;
                        document.body.appendChild(el);
                        setTimeout(() => el.remove(), 4200);
                    } catch (_) { /* ignore */ }
                }, 400);
                // Drop query noise after toast (keep list=1)
                try {
                    u.searchParams.delete('approved');
                    u.searchParams.delete('refresh');
                    history.replaceState({}, '', u.pathname + u.search);
                } catch (_) { /* ignore */ }
            }
        } else {
            showLookup();
        }
    } catch (_) {
        showLookup();
    }
})();

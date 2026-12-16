/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Full-screen Exiting view — prefer cached validate payload (O(1) Map lookup).
 *               Call validate API only on cache miss (e.g. deep-link without prior list load).
 */
(function () {
    'use strict';

    const page = document.getElementById('evePage');
    const T = window.ExistingViewTable;
    const Cache = window.ExistingViewCache;
    if (!page || !T) return;

    const cfg = {
        validateUrl: page.getAttribute('data-validate-url') || 'purchase-order/validate',
        pdfUrl: page.getAttribute('data-pdf-url') || 'purchase-order/pdf',
        passUrl: page.getAttribute('data-pass-url') || 'purchase-order/pass',
        portalRevertUrl: page.getAttribute('data-portal-revert-url') || 'purchase-order/portal-revert',
        purchaseOrderUrl: page.getAttribute('data-purchase-order-url') || 'purchase-order',
        validationLogUrl: page.getAttribute('data-validation-log-url') || 'purchase-order/validation-log',
        usersUrl: page.getAttribute('data-users-url') || 'purchase-order/users',
        sendMailUrl: page.getAttribute('data-send-mail-url') || 'purchase-order/send-mail',
        // Fallbacks are sibling paths of /existing-view/exiting (last URL segment is replaced)
        manualMapUrl: page.getAttribute('data-manual-map-url') || 'manual-map',
        manualMapDeleteUrl: page.getAttribute('data-manual-map-delete-url') || 'manual-map-delete',
        manualMapLogUrl: page.getAttribute('data-manual-map-log-url') || 'manual-map-log',
        passLogUrl: page.getAttribute('data-pass-log-url') || 'purchase-order/pass-log',
        sentLogUrl: page.getAttribute('data-sent-log-url') || 'po-costing/related-po/sent-log',
        releaseStatusUrl: page.getAttribute('data-release-status-url') || 'po-costing/related-po/status',
        existingUrl: page.getAttribute('data-existing-url') || 'existing-view?list=1',
        exitingUrl: page.getAttribute('data-exiting-url') || 'existing-view/exiting',
        canPass: page.getAttribute('data-can-pass') === '1',
        canPortalRevert: page.getAttribute('data-can-portal-revert') === '1',
        currentUser: String(page.getAttribute('data-current-user') || 'User').trim() || 'User',
        startPo: String(page.getAttribute('data-start-po') || '').replace(/\D/g, ''),
        startMat: String(page.getAttribute('data-start-mat') || 'all').toLowerCase(),
    };

    T.setZcostUrl(page.getAttribute('data-zcost-url') || 'zcost');

    const $ = (id) => document.getElementById(id);
    const esc = (v) => String(v ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    let hiddenCols = T.loadHidden();
    let records = [];
    let summary = null;
    let payloadMeta = null;
    let itemsCache = [];
    let sentUsersCache = [];
    let formulaAnchor = null;

    function classicListHref(extra = {}) {
        const u = new URL(cfg.existingUrl || 'existing-view?list=1', window.location.href);
        u.searchParams.set('list', '1');
        if (extra.refresh) u.searchParams.set('refresh', '1');
        if (extra.approved) u.searchParams.set('approved', String(extra.approved).replace(/\D/g, ''));
        return u.pathname + u.search;
    }

    function workbenchUrl(action) {
        const u = new URL(cfg.purchaseOrderUrl, window.location.origin);
        u.searchParams.set('view', 'costing');
        u.searchParams.set('po', cfg.startPo);
        if (cfg.startMat && cfg.startMat !== 'all') u.searchParams.set('mat_cat', cfg.startMat);
        if (action) u.searchParams.set('open', action);
        // After Approve: e-sign tab closes / falls back to Classic View list
        if (action === 'pass') {
            u.searchParams.set('from', 'classic');
            u.searchParams.set('return', classicListHref({ refresh: true, approved: cfg.startPo }));
        }
        return u.pathname + u.search;
    }

    /**
     * Called from Pass/e-sign tab after SAP Approved succeeds.
     * Focus this tab → Classic View list (approved PO leaves NotApproved list).
     */
    function onPoApprovedFromPass(approvedPo) {
        const po = String(approvedPo || cfg.startPo || '').replace(/\D/g, '');
        toast(po ? `PO ${po} approved — opening Classic View…` : 'PO approved — opening Classic View…');
        try {
            if (Cache) {
                if (po && typeof Cache.removeValidate === 'function') Cache.removeValidate(po);
                if (typeof Cache.clearAll === 'function') Cache.clearAll();
            }
        } catch (_) { /* ignore */ }
        try { window.focus(); } catch (_) { /* ignore */ }
        window.setTimeout(() => {
            window.location.assign(classicListHref({ refresh: true, approved: po }));
        }, 180);
    }

    function toast(msg, ok = true) {
        const el = document.createElement('div');
        el.className = ok ? 'pcw-toast is-ok' : 'pcw-toast is-warn';
        el.textContent = String(msg || '');
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 4200);
    }

    function openOffcanvas(id) {
        const shell = $(id);
        if (!shell) return;
        shell.hidden = false;
        shell.setAttribute('aria-hidden', 'false');
        document.body.classList.add('pcw-action-offcanvas-open');
        requestAnimationFrame(() => shell.classList.add('is-open'));
    }

    function closeOffcanvas(id) {
        const shell = $(id);
        if (!shell) return;
        shell.classList.remove('is-open');
        shell.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('pcw-action-offcanvas-open');
        setTimeout(() => {
            if (!shell.classList.contains('is-open')) shell.hidden = true;
        }, 280);
    }

    function avatarLetter(name) {
        const s = String(name || '').trim();
        return (s ? s.charAt(0) : '?').toUpperCase();
    }

    function formatWhen(raw) {
        return String(raw || '').replace('T', ' ').slice(0, 19) || '—';
    }

    function extractMentionsFromText(text) {
        const out = [];
        const seen = new Set();
        String(text || '').replace(/@([A-Za-z0-9._-]+)/g, (_, name) => {
            const key = String(name).toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                out.push(name);
            }
            return _;
        });
        return out;
    }

    function getMentionContext(ta) {
        if (!ta) return null;
        const pos = ta.selectionStart ?? 0;
        const before = String(ta.value || '').slice(0, pos);
        const m = before.match(/(^|[\s([{])@([A-Za-z0-9._-]*)$/);
        if (!m) return null;
        const query = m[2] || '';
        const start = pos - query.length - 1;
        return { start, end: pos, query };
    }

    let mentionTimer = null;
    let mentionUsers = [];
    let mentionActiveIdx = -1;
    let activeRemarksTa = null;

    function getActiveRemarksTa() {
        if (activeRemarksTa && document.contains(activeRemarksTa)) return activeRemarksTa;
        return $('eveValidateRemarks') || $('pcwValidateRemarks');
    }

    function setActiveRemarksTa(ta) {
        if (ta) activeRemarksTa = ta;
    }

    function mentionMenuFor(ta) {
        if (ta && ta.id === 'eveValidateRemarks') return $('eveMentionMenu');
        return $('pcwMentionMenu');
    }

    function composeShellFor(ta) {
        if (ta && ta.id === 'eveValidateRemarks') {
            return { compose: $('eveActivityCompose'), actions: $('eveActivityComposeActions') };
        }
        return { compose: $('pcwActivityCompose'), actions: $('pcwActivityComposeActions') };
    }

    function openComposeUi(ta) {
        const shell = composeShellFor(ta);
        shell.compose?.classList.add('is-open');
        if (shell.actions) shell.actions.hidden = false;
    }

    function resetComposeUi(ta) {
        if (ta) ta.value = '';
        const shell = composeShellFor(ta);
        shell.compose?.classList.remove('is-open');
        if (shell.actions) shell.actions.hidden = true;
    }

    function hideMentionMenu() {
        ['pcwMentionMenu', 'eveMentionMenu'].forEach((id) => {
            const menu = $(id);
            if (!menu) return;
            menu.hidden = true;
            menu.innerHTML = '';
        });
        mentionUsers = [];
        mentionActiveIdx = -1;
    }

    function renderMentionMenu(users) {
        const menu = mentionMenuFor(getActiveRemarksTa());
        if (!menu) return;
        mentionUsers = users || [];
        if (!mentionUsers.length) {
            menu.innerHTML = '<div class="pcw-mention-empty">No portal users found</div>';
            menu.hidden = false;
            mentionActiveIdx = -1;
            return;
        }
        mentionActiveIdx = 0;
        menu.innerHTML = mentionUsers.map((u, i) => {
            const initial = avatarLetter(u.username || '?');
            const meta = [u.email, u.department, u.role].filter(Boolean).join(' · ') || '—';
            return `<button type="button" class="pcw-mention-option${i === 0 ? ' is-active' : ''}" role="option"
                data-idx="${i}" data-username="${esc(u.username)}" data-email="${esc(u.email || '')}">
                <span class="pcw-activity-avatar" aria-hidden="true">${esc(initial)}</span>
                <span class="pcw-mention-meta">
                    <strong>@${esc(u.username)}</strong>
                    <small>${esc(meta)}</small>
                </span>
            </button>`;
        }).join('');
        menu.hidden = false;
    }

    async function searchMentionUsers(q) {
        const params = new URLSearchParams({ q: q || '', limit: '8', _: String(Date.now()) });
        try {
            const res = await fetch(`${cfg.usersUrl}?${params}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store',
            });
            const json = await res.json().catch(() => ({}));
            const users = Array.isArray(json?.data?.users) ? json.data.users : [];
            if (!getMentionContext(getActiveRemarksTa())) {
                hideMentionMenu();
                return;
            }
            renderMentionMenu(users.map((u) => ({
                id: String(u.id ?? u.user_id ?? u.username ?? ''),
                username: String(u.username || u.name || u.id || ''),
                email: String(u.email || ''),
                department: String(u.department || ''),
                role: String(u.role || u.user_role || ''),
            })).filter((u) => u.username));
        } catch (_) {
            renderMentionMenu([]);
        }
    }

    function scheduleMentionLookup() {
        const ta = getActiveRemarksTa();
        const ctx = getMentionContext(ta);
        if (!ctx) {
            hideMentionMenu();
            return;
        }
        clearTimeout(mentionTimer);
        mentionTimer = setTimeout(() => { void searchMentionUsers(ctx.query); }, 120);
    }

    function insertMention(username) {
        const ta = getActiveRemarksTa();
        if (!ta || !username) return;
        const ctx = getMentionContext(ta);
        const value = String(ta.value || '');
        const start = ctx ? ctx.start : ta.selectionStart;
        const end = ctx ? ctx.end : ta.selectionStart;
        const insert = `@${username} `;
        ta.value = value.slice(0, start) + insert + value.slice(end);
        const caret = start + insert.length;
        ta.focus();
        ta.setSelectionRange(caret, caret);
        hideMentionMenu();
        openComposeUi(ta);
    }

    function moveMentionActive(delta) {
        if (!mentionUsers.length) return;
        const menu = mentionMenuFor(getActiveRemarksTa());
        if (!menu || menu.hidden) return;
        mentionActiveIdx = (mentionActiveIdx + delta + mentionUsers.length) % mentionUsers.length;
        menu.querySelectorAll('.pcw-mention-option').forEach((el, i) => {
            el.classList.toggle('is-active', i === mentionActiveIdx);
        });
        menu.querySelector('.pcw-mention-option.is-active')?.scrollIntoView({ block: 'nearest' });
    }

    function acceptActiveMention() {
        if (mentionActiveIdx < 0 || !mentionUsers[mentionActiveIdx]) return false;
        insertMention(mentionUsers[mentionActiveIdx].username);
        return true;
    }

    /** Short timeline time label (e.g. 5:09 PM / a day ago). */
    function formatTimelineWhen(raw) {
        const s = String(raw || '').trim();
        if (!s) return '—';
        const d = new Date(s.includes('T') ? s : s.replace(' ', 'T'));
        if (Number.isNaN(d.getTime())) return formatWhen(s);
        const now = Date.now();
        const diffMs = now - d.getTime();
        const dayMs = 86400000;
        if (diffMs >= 0 && diffMs < dayMs) {
            return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        }
        const days = Math.floor(diffMs / dayMs);
        if (days === 1) return 'a day ago';
        if (days > 1 && days < 7) return `${days} days ago`;
        return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    function activityTone(status) {
        const st = String(status || '').toUpperCase();
        if (st === 'COMMENT') return 'is-comment';
        if (st.includes('PASS') || st.includes('APPROV')) return 'is-pass';
        if (st.includes('REVERT') || st.includes('REJECT')) return 'is-warn';
        if (st.includes('RELEASE') || st.includes('SAP')) return 'is-release';
        if (st.includes('SEND') || st.includes('SENT')) return 'is-sent';
        return 'is-update';
    }

    function formatRemarkDetail(raw) {
        const text = esc(String(raw || '').trim());
        if (!text) return '';
        // Tint @mentions like the Status & Remarks mock
        return text.replace(/@([A-Za-z0-9._-]+)/g, '<span class="eve-tl-mention">@$1</span>');
    }

    function activityTargets() {
        return [
            { body: $('pcwHistoryBody'), count: $('pcwHistoryCount') },
            { body: $('eveHistoryBody'), count: $('eveHistoryCount') },
        ].filter((t) => t.body);
    }

    function setActivityLoading(msg) {
        activityTargets().forEach(({ body, count }) => {
            if (count) count.textContent = msg === '—' ? '—' : (msg || 'Loading…');
            body.classList.remove('is-timeline', 'is-compact');
            body.hidden = false;
            body.innerHTML = `<div class="pcw-history-empty">${esc(msg === '—' ? 'Load a PO to see Status & Remarks.' : (msg || 'Loading activity…'))}</div>`;
        });
        const hideBtn = $('eveRemarksHideDetails');
        if (hideBtn) {
            hideBtn.textContent = 'Hide';
            hideBtn.title = 'Hide activity details';
        }
        const hideBtn2 = $('pcwActivityHideDetails');
        if (hideBtn2) {
            hideBtn2.textContent = 'Hide';
            hideBtn2.title = 'Hide activity details';
        }
    }

    function renderActivityHtml(logs) {
        return logs.map((log) => {
            const byUser = String(log.created_by || '').trim() || '—';
            const remarks = String(log.description || '').trim();
            const st = String(log.validation_status || '');
            const action = st === 'COMMENT' ? 'added a comment' : 'updated this PO';
            const whenRaw = log.when || log.created_at;
            const tone = activityTone(st);
            return `<article class="eve-tl-item ${tone}" role="listitem">
                <time class="eve-tl-when" datetime="${esc(formatWhen(whenRaw))}" title="${esc(formatWhen(whenRaw))}">${esc(formatTimelineWhen(whenRaw))}</time>
                <span class="eve-tl-rail" aria-hidden="true"><span class="eve-tl-dot"></span></span>
                <div class="eve-tl-body">
                    <div class="eve-tl-text"><strong>${esc(byUser)}</strong> ${action}</div>
                    ${remarks ? `<div class="eve-tl-detail">${formatRemarkDetail(remarks)}</div>` : ''}
                </div>
            </article>`;
        }).join('');
    }

    async function loadActivityFeed(po) {
        const targets = activityTargets();
        if (!targets.length) return;
        if (!po) {
            setActivityLoading('—');
            return;
        }
        targets.forEach(({ body, count }) => {
            if (count) count.textContent = 'Loading…';
            body.classList.remove('is-timeline');
            body.hidden = false;
            body.innerHTML = '<div class="pcw-history-empty">Loading activity…</div>';
        });
        try {
            const res = await fetch(`${cfg.validationLogUrl}?po=${encodeURIComponent(po)}&_=${Date.now()}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store',
            });
            const json = await res.json().catch(() => ({}));
            const logs = Array.isArray(json?.data?.logs) ? json.data.logs : [];
            const countLabel = logs.length
                ? `${logs.length} activit${logs.length === 1 ? 'y' : 'ies'}`
                : '0 activities';
            if (!logs.length) {
                targets.forEach(({ body, count }) => {
                    if (count) count.textContent = countLabel;
                    body.classList.remove('is-timeline');
                    body.innerHTML = '<div class="pcw-history-empty">No comments or activity yet.</div>';
                });
                return;
            }
            const html = renderActivityHtml(logs);
            targets.forEach(({ body, count }) => {
                if (count) count.textContent = countLabel;
                body.classList.add('is-timeline');
                body.classList.remove('is-compact');
                body.hidden = false;
                body.innerHTML = html;
            });
        } catch (err) {
            targets.forEach(({ body, count }) => {
                if (count) count.textContent = 'Error';
                body.classList.remove('is-timeline');
                body.innerHTML = `<div class="pcw-history-empty">${esc(err.message || 'Failed to load activity')}</div>`;
            });
        }
    }

    function openRemarksPanel() {
        if (!cfg.startPo) return;
        if ($('pcwLoginUserName')) $('pcwLoginUserName').textContent = cfg.currentUser;
        const avatar = $('pcwActivityAvatar');
        if (avatar) avatar.textContent = avatarLetter(cfg.currentUser);
        if ($('pcwValidateRemarks')) $('pcwValidateRemarks').value = '';
        const actions = $('pcwActivityComposeActions');
        if (actions) actions.hidden = true;
        $('pcwActivityCompose')?.classList.remove('is-open');
        hideMentionMenu();
        // Keep under-table panel in view, then open compose drawer
        $('eveRemarksPanel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        openOffcanvas('pcwValidateModal');
        void loadActivityFeed(cfg.startPo);
    }

    function parseWhenMs(raw) {
        const s = String(raw || '').trim();
        if (!s) return 0;
        const d = new Date(s.includes('T') ? s : s.replace(' ', 'T'));
        const ms = d.getTime();
        return Number.isNaN(ms) ? 0 : ms;
    }

    function formatAuditWhen(raw) {
        const ms = parseWhenMs(raw);
        if (!ms) return '—';
        const d = new Date(ms);
        const datePart = d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
        const timePart = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        return `${datePart} · ${timePart}`;
    }

    function formatCommentHtml(text) {
        return esc(text).replace(/@([A-Za-z0-9._-]+)/g, '<span class="eve-tl-mention pcw-mention">@$1</span>');
    }

    function mapActionLabel(act) {
        const a = String(act || '').toUpperCase();
        if (a === 'MAP') return 'Mapped costing';
        if (a === 'CHANGE') return 'Changed costing map';
        if (a === 'REMOVE') return 'Removed costing map';
        if (a === 'CURRENT') return 'Saved costing map';
        return a || 'Manual costing';
    }

    async function fetchJsonSafe(url) {
        try {
            const res = await fetch(url, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store',
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) return null;
            return json;
        } catch (_) {
            return null;
        }
    }

    function normalizeActivityEvents(remarkLogs, mapLogs, sentRows, passRows, releaseRows) {
        const events = [];

        (remarkLogs || []).forEach((log) => {
            const st = String(log.validation_status || '').toUpperCase();
            let kind = 'remark';
            let title = 'Status update';
            if (st === 'COMMENT') {
                kind = 'remark';
                title = 'Remark';
            } else if (st === 'VALIDATE_PO') {
                kind = 'validate';
                title = 'Validated PO';
            } else if (st === 'NOT_VALIDATE') {
                kind = 'reject';
                title = 'Not validated';
            } else if (st === 'DRAFT' || st === 'REVIEW' || st === 'RELEASED') {
                kind = st.toLowerCase();
                title = st.charAt(0) + st.slice(1).toLowerCase();
            } else if (st) {
                title = st.replace(/_/g, ' ');
            }
            const by = String(log.created_by || log.assigned_username || '').trim() || '—';
            const desc = String(log.description || '').trim();
            events.push({
                when: log.when || log.created_at || '',
                kind,
                user: by,
                title,
                detail: desc,
                email: String(log.assigned_email || '').trim(),
            });
        });

        (mapLogs || []).forEach((row) => {
            const act = String(row.action || '').toUpperCase();
            const poItem = String(row.po_item || '').replace(/^0+/, '') || '—';
            const newLine = [row.new_quotation_no, row.new_zcost_item, row.new_maktx]
                .map((v) => String(v || '').trim()).filter(Boolean).join(' - ');
            const oldLine = [row.old_quotation_no, row.old_zcost_item, row.old_maktx]
                .map((v) => String(v || '').trim()).filter(Boolean).join(' - ');
            let detail = `PO item ${poItem}`;
            if (newLine) detail += ` → ${newLine}`;
            else if (oldLine) detail += ` (was ${oldLine})`;
            events.push({
                when: row.acted_at || '',
                kind: 'map',
                user: String(row.acted_by || '').trim() || '—',
                title: mapActionLabel(act),
                detail,
                email: '',
            });
        });

        (sentRows || []).forEach((row) => {
            const status = String(row.sent_receive_status || row.status || 'Sent').trim() || 'Sent';
            const isRecv = status.toLowerCase().includes('receiv');
            const from = String(row.from_username || '').trim();
            const to = String(row.to_username || '').trim();
            const email = String(row.to_email || '').trim();
            const note = String(row.remarks || '').trim();
            const parts = [];
            if (from) parts.push(`from ${from}`);
            if (to) parts.push(`to ${to}`);
            if (email) parts.push(email);
            if (note) parts.push(note);
            events.push({
                when: row.created_at || '',
                kind: isRecv ? 'receive' : 'sent',
                user: from || to || '—',
                title: isRecv ? 'Received' : 'Sent',
                detail: parts.join(' · '),
                email,
            });
        });

        const releaseAt = (whenMs) => {
            let best = '';
            let bestMs = -1;
            (releaseRows || []).forEach((r) => {
                const ms = parseWhenMs(r.created_on);
                if (!ms || ms > whenMs) return;
                if (ms >= bestMs) {
                    bestMs = ms;
                    best = String(r.status || '').trim();
                }
            });
            return best;
        };

        (passRows || []).forEach((row) => {
            const action = String(row.action || '').toLowerCase();
            let status = String(row.status || row.remarks || '').trim();
            if (/^portalreverted$/i.test(status.replace(/\s+/g, ''))) status = 'Portal Reverted';
            let kind = 'esign';
            let title = status || 'E-Sign status';
            if (action === 'approve' || action === 'pass') {
                kind = 'approve';
                title = status || (action === 'approve' ? 'Approved' : 'Pass PO');
            } else if (action === 'portal_revert') {
                kind = 'revert';
                title = status || 'Portal Reverted';
            } else if (action === 'revert' || action === 'unapprove') {
                kind = 'revert';
                title = status || 'Reverted';
            } else if (action === 'esign') {
                kind = 'esign';
                title = status || 'E-Sign Completed';
                const rel = releaseAt(parseWhenMs(row.created_at));
                if (rel && !/\((draft|review|released)\)/i.test(title)) {
                    title = `${title} (${rel})`;
                }
            }
            const metaBits = [];
            if (row.request_id) metaBits.push(`Req ${row.request_id}`);
            const note = String(row.remarks || '').trim();
            if (note && note !== status && note !== title && !/^portal\s*reverted$/i.test(note)) {
                metaBits.push(note);
            }
            if (row.success === false) metaBits.push('Failed');
            events.push({
                when: row.created_at || '',
                kind,
                user: String(row.username || '').trim() || '—',
                title,
                detail: metaBits.join(' · '),
                email: '',
            });
        });

        (releaseRows || []).forEach((row) => {
            const status = String(row.status || '').trim() || 'Status';
            const key = status.toLowerCase();
            let kind = 'release';
            if (key === 'draft') kind = 'draft';
            else if (key === 'review') kind = 'review';
            else if (key === 'released') kind = 'released';
            const note = String(row.remarks || '').trim();
            if (key === 'draft' && /^portal\s*reverted$/i.test(note)) return;
            events.push({
                when: row.created_on || '',
                kind,
                user: String(row.created_by || '').trim() || '—',
                title: status,
                detail: note,
                email: '',
            });
        });

        events.sort((a, b) => parseWhenMs(b.when) - parseWhenMs(a.when));
        return events;
    }

    function renderAuditTimelineHtml(events) {
        if (!events.length) {
            return '<div class="pcw-history-empty">No audit activity yet.</div>';
        }
        return `<ol class="eve-log-timeline is-vertical">${events.map((ev) => {
            const user = String(ev.user || '').trim() || '—';
            const email = String(ev.email || '').trim();
            const titleText = String(ev.title || '').trim() || 'Log';
            const detail = String(ev.detail || '').trim();
            const sub = detail && detail.toLowerCase() !== titleText.toLowerCase()
                ? `<div class="eve-log-tl-sub">${formatCommentHtml(detail)}</div>`
                : '';
            return `<li class="eve-log-tl-item is-${esc(ev.kind)}" role="listitem">
                <time class="eve-log-tl-when" datetime="${esc(formatWhen(ev.when))}">${esc(formatAuditWhen(ev.when))}</time>
                <span class="eve-log-tl-rail" aria-hidden="true"><span class="eve-log-tl-dot"></span></span>
                <div class="eve-log-tl-body">
                    <div class="eve-log-tl-text">${esc(titleText)}</div>
                    ${sub}
                    <div class="eve-log-tl-meta">
                        <span class="eve-log-tl-user">${esc(user)}${email ? ` · ${esc(email)}` : ''}</span>
                    </div>
                </div>
            </li>`;
        }).join('')}</ol>`;
    }

    async function loadAuditFeed(po) {
        const body = $('eveAuditBody');
        const countEl = $('eveAuditCount');
        if (!body) return;
        if (!po) {
            if (countEl) countEl.textContent = '—';
            body.innerHTML = '<div class="pcw-history-empty">Load a PO to see audit activity.</div>';
            return;
        }
        if (countEl) countEl.textContent = 'Loading…';
        body.innerHTML = '<div class="pcw-history-empty">Loading audit…</div>';
        body.classList.remove('is-compact');
        body.hidden = false;
        try {
            const bust = String(Date.now());
            const mapUrl = new URL(cfg.manualMapLogUrl || 'manual-map-log', window.location.href);
            mapUrl.searchParams.set('po', po);
            mapUrl.searchParams.set('limit', '300');
            mapUrl.searchParams.set('_', bust);

            const sentUrl = new URL(cfg.sentLogUrl || 'po-costing/related-po/sent-log', window.location.href);
            sentUrl.searchParams.set('po', po);
            sentUrl.searchParams.set('limit', '100');
            sentUrl.searchParams.set('_', bust);

            const passUrl = new URL(cfg.passLogUrl || 'purchase-order/pass-log', window.location.href);
            passUrl.searchParams.set('po', po);
            passUrl.searchParams.set('history', '1');
            passUrl.searchParams.set('limit', '80');
            passUrl.searchParams.set('_', bust);

            const releaseUrl = new URL(cfg.releaseStatusUrl || 'po-costing/related-po/status', window.location.href);
            releaseUrl.searchParams.set('po', po);
            releaseUrl.searchParams.set('history', '1');
            releaseUrl.searchParams.set('limit', '80');
            releaseUrl.searchParams.set('_', bust);

            const [valJson, mapJson, sentJson, passJson, releaseJson] = await Promise.all([
                fetchJsonSafe(`${cfg.validationLogUrl}?po=${encodeURIComponent(po)}&limit=200&_=${bust}`),
                fetchJsonSafe(mapUrl.toString()),
                fetchJsonSafe(sentUrl.toString()),
                fetchJsonSafe(passUrl.toString()),
                fetchJsonSafe(releaseUrl.toString()),
            ]);

            const remarkLogs = Array.isArray(valJson?.data?.logs) ? valJson.data.logs : [];
            const mapLogs = Array.isArray(mapJson?.data?.log) ? mapJson.data.log : [];
            const sentRows = Array.isArray(sentJson?.data?.rows) ? sentJson.data.rows : [];
            const passRows = Array.isArray(passJson?.data?.rows) ? passJson.data.rows : [];
            const releaseRows = Array.isArray(releaseJson?.data?.rows) ? releaseJson.data.rows : [];
            const events = normalizeActivityEvents(remarkLogs, mapLogs, sentRows, passRows, releaseRows);

            if (countEl) {
                countEl.textContent = events.length
                    ? `${events.length} log${events.length === 1 ? '' : 's'}`
                    : '0 logs';
            }
            body.innerHTML = renderAuditTimelineHtml(events);
            const hideBtn = $('eveAuditHideDetails');
            if (hideBtn) {
                hideBtn.textContent = 'Hide';
                hideBtn.title = 'Hide audit details';
            }
        } catch (err) {
            if (countEl) countEl.textContent = 'Error';
            body.innerHTML = `<div class="pcw-history-empty">${esc(err.message || 'Failed to load audit')}</div>`;
        }
    }

    function openAuditPanel() {
        if (!cfg.startPo) return;
        openOffcanvas('eveAuditModal');
        void loadAuditFeed(cfg.startPo);
    }

    function closeAuditPanel() {
        closeOffcanvas('eveAuditModal');
    }

    async function saveRemark(fromTa) {
        const ta = fromTa || getActiveRemarksTa();
        const description = String(ta?.value || '').trim();
        if (!description) {
            window.alert('Write a comment first.');
            ta?.focus();
            return;
        }
        const saveBtn = ta && ta.id === 'eveValidateRemarks'
            ? $('eveValidateSave')
            : $('pcwValidateSave');
        if (saveBtn) saveBtn.disabled = true;
        try {
            const res = await fetch(cfg.validationLogUrl, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    purchase_order: cfg.startPo,
                    mat_cat: cfg.startMat || 'all',
                    assigned_username: cfg.currentUser || 'system',
                    validation_status: 'COMMENT',
                    description,
                    mentions: extractMentionsFromText(description),
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || 'Could not save comment');
            }
            hideMentionMenu();
            resetComposeUi(ta);
            await loadActivityFeed(cfg.startPo);
            toast('Comment saved');
        } catch (err) {
            toast(err.message || 'Could not save comment', false);
        } finally {
            if (saveBtn) saveBtn.disabled = false;
        }
    }

    function sentShowError(msg) {
        const el = $('pcwSentError');
        if (!el) return;
        if (!msg) {
            el.hidden = true;
            el.textContent = '';
            return;
        }
        el.hidden = false;
        el.textContent = msg;
    }

    function setSentUser(u) {
        if ($('pcwSentUser')) $('pcwSentUser').value = u?.id || '';
        if ($('pcwSentUsername')) $('pcwSentUsername').value = u?.username || '';
        if ($('pcwSentUserSearch')) $('pcwSentUserSearch').value = u?.username || '';
        if ($('pcwSentEmail')) $('pcwSentEmail').value = u?.email || '';
        if ($('pcwSentUserClear')) $('pcwSentUserClear').hidden = !(u?.id || u?.username);
        closeSentUserList();
    }

    function clearSentUser() {
        setSentUser(null);
        if ($('pcwSentUserSearch')) $('pcwSentUserSearch').value = '';
        if ($('pcwSentUserClear')) $('pcwSentUserClear').hidden = true;
    }

    function closeSentUserList() {
        const list = $('pcwSentUserList');
        if (list) list.hidden = true;
        $('pcwSentUserSearch')?.setAttribute('aria-expanded', 'false');
    }

    function renderSentUserList(q) {
        const list = $('pcwSentUserList');
        if (!list) return;
        const needle = String(q || '').trim().toLowerCase();
        const rows = sentUsersCache.filter((u) => {
            if (!needle) return true;
            return `${u.username} ${u.email} ${u.id}`.toLowerCase().includes(needle);
        }).slice(0, 40);
        if (!rows.length) {
            list.innerHTML = '<li class="pcw-sent-combo-empty">No users found</li>';
        } else {
            list.innerHTML = rows.map((u) => `
                <li class="pcw-sent-combo-option" role="option"
                    data-id="${esc(u.id)}" data-username="${esc(u.username)}" data-email="${esc(u.email)}">
                    <strong>${esc(u.username || u.id)}</strong>
                    <span>${esc(u.email || '—')}</span>
                </li>
            `).join('');
        }
        list.hidden = false;
        $('pcwSentUserSearch')?.setAttribute('aria-expanded', 'true');
    }

    async function loadSentUsers() {
        try {
            const res = await fetch(`${cfg.usersUrl}?limit=80&_=${Date.now()}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store',
            });
            const json = await res.json().catch(() => ({}));
            const users = Array.isArray(json?.data?.users) ? json.data.users : [];
            sentUsersCache = users.map((u) => ({
                id: String(u.id ?? u.user_id ?? u.username ?? ''),
                username: String(u.username || u.name || u.id || ''),
                email: String(u.email || ''),
            })).filter((u) => u.id || u.username);
        } catch (_) {
            sentUsersCache = [];
        }
    }

    function openSentPanel() {
        if (!cfg.startPo) return;
        const shell = $('pcwSentModal');
        if (!shell) {
            toast('Send modal is unavailable', false);
            return;
        }
        if ($('pcwSentPo')) $('pcwSentPo').value = cfg.startPo;
        if ($('pcwSentPoLabel')) $('pcwSentPoLabel').textContent = `PO ${cfg.startPo}`;
        if ($('pcwSentRemarks')) $('pcwSentRemarks').value = '';
        if ($('pcwSentStatus')) $('pcwSentStatus').value = '';
        clearSentUser();
        sentShowError('');
        shell.hidden = false;
        shell.setAttribute('aria-hidden', 'false');
        document.body.classList.add('pcw-sent-open');
        requestAnimationFrame(() => shell.classList.add('is-open'));
        void loadSentUsers();
        setTimeout(() => $('pcwSentUserSearch')?.focus(), 40);
    }

    function closeSentPanel() {
        const shell = $('pcwSentModal');
        if (!shell) return;
        closeSentUserList();
        shell.classList.remove('is-open');
        shell.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('pcw-sent-open');
        setTimeout(() => { shell.hidden = true; }, 200);
    }

    async function submitSentMail() {
        const po = cfg.startPo;
        const userId = String($('pcwSentUser')?.value || '').trim();
        const username = String($('pcwSentUsername')?.value || $('pcwSentUserSearch')?.value || '').trim();
        const email = String($('pcwSentEmail')?.value || '').trim();
        const remarks = String($('pcwSentRemarks')?.value || '').trim();
        const status = String($('pcwSentStatus')?.value || '').trim();
        sentShowError('');
        if (!userId && !username) {
            sentShowError('Select a username.');
            return;
        }
        if (!status) {
            sentShowError('Enter a status.');
            return;
        }
        if (!remarks) {
            sentShowError('Note is required.');
            return;
        }
        const btn = $('pcwSentSubmit');
        const label = btn?.querySelector('.pcw-sent-submit-label');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('is-loading');
        }
        if (label) label.textContent = 'Sending…';
        try {
            const res = await fetch(cfg.sendMailUrl, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    po, user_id: userId, username, email, remarks, note: remarks, status,
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || 'Could not send mail');
            }
            closeSentPanel();
            toast(json.message || `Mail sent to ${username || email}`);
        } catch (err) {
            sentShowError(err.message || 'Could not send mail');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('is-loading');
            }
            if (label) label.textContent = 'Send mail';
        }
    }

    function pdfHref() {
        const u = new URL(cfg.pdfUrl, window.location.origin);
        u.searchParams.set('po', cfg.startPo);
        u.searchParams.set('_', String(Date.now()));
        return u.toString();
    }

    function fillMetrics(items) {
        const m = T.headerMetrics(items);
        const unit = m.uom || '—';
        const sign = m.qtyVar > 0 ? '+' : '';
        if ($('eveMetPoQty')) $('eveMetPoQty').textContent = `${T.qty(m.poQty)} ${unit}`;
        if ($('eveMetBom')) $('eveMetBom').textContent = `${T.qty(m.bomQty)} ${unit}`;
        if ($('eveMetVar')) {
            $('eveMetVar').textContent = `${sign}${T.qty(m.qtyVar)} ${unit} (${sign}${m.qtyVarPct}%)`;
            $('eveMetVar').classList.toggle('is-warn', m.qtyVar < 0);
        }
        if ($('eveMetPoRate')) $('eveMetPoRate').textContent = `${T.money(m.poRate)} / ${unit}`;
        if ($('eveMetCostRate')) $('eveMetCostRate').textContent = `${T.money(m.avgCost)} / ${unit}`;
    }

    function syncActionButtons() {
        const ready = !!cfg.startPo && records.length > 0;
        ['eveSalesBtn', 'eveOpenPdfBtn', 'eveSentBtn', 'eveRemarksBtn', 'eveAuditBtn'].forEach((id) => {
            const btn = $(id);
            if (btn) btn.disabled = !ready;
        });
        const inlineTa = $('eveValidateRemarks');
        if (inlineTa) inlineTa.disabled = !ready;
        const avatar = $('eveActivityAvatar');
        if (avatar) avatar.textContent = avatarLetter(cfg.currentUser);
        syncHeaderControls();
    }

    function rowStatusKey(r) {
        if (T && typeof T.statusOf === 'function') {
            return T.statusOf(r, records, cfg.startPo).key;
        }
        if (Cache && typeof Cache.rowStatusOf === 'function') {
            return Cache.rowStatusOf(r).key;
        }
        return 'mapping';
    }

    function isApprovedStatus() {
        const approvedRaw = String(
            payloadMeta?.approved_status
            || payloadMeta?.header?.approved_status
            || payloadMeta?.header?.ApprovedStatus
            || 'NotApproved'
        ).toLowerCase().replace(/\s+/g, '');
        return approvedRaw !== ''
            && !approvedRaw.includes('not')
            && (approvedRaw === 'approved' || approvedRaw === 'a' || approvedRaw === 'x'
                || approvedRaw === 'true' || approvedRaw === '1');
    }

    function syncHeaderControls() {
        const passBtn = $('evePassBtn');
        const revertBtn = $('evePortalRevertBtn');
        const statusEl = $('evePassStatus');
        const isApproved = isApprovedStatus();
        const hasMapping = records.some((r) => rowStatusKey(r) === 'mapping');
        const hasReview = records.some((r) => rowStatusKey(r) === 'review');
        const canPassApi = summary?.can_pass_po;

        let statusText = 'STATUS : —';
        let statusCls = '';
        if (!records.length) {
            statusText = 'STATUS : No Data';
            statusCls = 'is-partial';
        } else if (isApproved) {
            statusText = 'STATUS : Approved';
            statusCls = 'is-passed';
        } else if (hasMapping) {
            statusText = 'STATUS : Mapping Required';
            statusCls = 'is-pending';
        } else if (hasReview) {
            statusText = 'STATUS : Need Review';
            statusCls = 'is-partial';
        } else {
            statusText = 'STATUS : NotApproved';
            statusCls = 'is-pending';
        }
        if (statusEl) {
            statusEl.textContent = statusText;
            statusEl.className = `pcw-cb-status${statusCls ? ` ${statusCls}` : ''}`;
        }

        if (passBtn) {
            if (!cfg.canPass) {
                passBtn.hidden = true;
            } else {
                const show = !isApproved && records.length > 0;
                const canNow = show && !hasMapping && !hasReview && canPassApi !== false;
                passBtn.hidden = !show;
                passBtn.disabled = !canNow;
                passBtn.title = isApproved
                    ? 'PO already approved'
                    : (!records.length
                        ? 'No PO items loaded'
                        : (hasMapping
                            ? 'Map all required items before Pass PO'
                            : (hasReview
                                ? 'All items must be Valid before Pass PO'
                                : (canPassApi === false ? 'Validation exceptions remain' : 'Pass PO'))));
            }
        }

        if (revertBtn) {
            // Approved PO: Pass PO and Portal Revert are both hidden
            const show = cfg.canPortalRevert && !!cfg.startPo && !isApproved;
            revertBtn.hidden = !show;
            revertBtn.disabled = !show;
            revertBtn.title = !cfg.canPortalRevert
                ? 'No permission to Portal Revert'
                : 'Portal Revert — clear release log + delete PO PDF';
        }
    }

    function exitingHref(po) {
        const base = cfg.exitingUrl || '/sap_reports/existing-view/exiting';
        const u = new URL(base, window.location.href);
        u.search = '';
        u.searchParams.set('po', String(po || '').replace(/\D/g, ''));
        if (cfg.startMat && cfg.startMat !== 'all') u.searchParams.set('mat_cat', cfg.startMat);
        return u.pathname + u.search;
    }

    function runHeaderSearch() {
        const raw = String($('eveHdrPo')?.value || '').trim();
        const po = raw.replace(/\D/g, '');
        if (!po) {
            window.alert('Enter a purchase order number');
            $('eveHdrPo')?.focus();
            return;
        }
        if ($('eveHdrPo')) $('eveHdrPo').value = po;

        // Different PO → open that Exiting page
        if (po !== cfg.startPo) {
            window.location.assign(exitingHref(po));
            return;
        }

        // Same PO → force fresh validate (do not silently reuse cache)
        if (Cache && typeof Cache.removeValidate === 'function') {
            Cache.removeValidate(po);
        }
        void loadPo({ force: true });
    }

    async function portalRevertPo() {
        if (!cfg.canPortalRevert || !cfg.startPo) return;
        const ok = window.confirm(
            `Portal Revert PO ${cfg.startPo}?\n\n`
            + '• Deletes rows from po_release_log\n'
            + '• Deletes PO PDF / e-sign files\n\n'
            + 'This does NOT call SAP.'
        );
        if (!ok) return;
        const btn = $('evePortalRevertBtn');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'REVERTING…';
        }
        try {
            const res = await fetch(cfg.portalRevertUrl, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                body: JSON.stringify({ po: cfg.startPo, action: 'portal_revert' }),
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json || json.success === false) {
                throw new Error(json?.message || json?.error || 'Portal revert failed');
            }
            if (Cache) Cache.clearAll();
            window.alert(json.message || 'Portal revert completed');
            window.location.href = cfg.existingUrl;
        } catch (err) {
            window.alert(err.message || 'Portal revert failed');
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'PORTAL REVERT';
            }
            syncHeaderControls();
        }
    }

    /** Fill Budget Per.Price from zCOST lines when validate/map omitted PURP. */
    function enrichRecordsPurp(recs, lines) {
        if (!Array.isArray(recs) || !recs.length || !Array.isArray(lines) || !lines.length) return recs;
        const linePurp = (l) => mapNum(l?.purp ?? l?.PURP ?? l?.Purp ?? l?.budget_per_price);
        const findLine = (r) => {
            const zItem = String(r.zcost_item || r.cost_item || r.costing_item_no || '').trim();
            const maktx = String(r.cost_description || r.maktx || '').trim().toLowerCase();
            const quote = mapDigits(r.costing_quotation_no || r.matched_quotation || '');
            const tot = mapNum(r.budget_cost_per_gmt ?? r.total_inr ?? r.cost_total_inr);
            const matchedKey = String(r.matched_line_key || '').trim();
            const lineNo = String(r.matched_line_no || r.line_no || '').trim();
            let best = null;
            for (let i = 0; i < lines.length; i++) {
                const l = lines[i];
                if (!l || linePurp(l) == null || linePurp(l) <= 0) continue;
                if (matchedKey && mapLineKey(l, i) === matchedKey) return l;
                const lItem = String(l.item || l.zcost_item || l.costing_item_no || '').trim();
                const lQuote = mapQuoteOf(l);
                const lMaktx = String(l.maktx || l.description || '').trim().toLowerCase();
                const lLine = String(l.line_no || '').trim();
                const lTot = mapNum(l.total_inr);
                if (zItem && lItem === zItem && (!quote || lQuote === quote)) {
                    if (!lineNo || lLine === lineNo) return l;
                    best = best || l;
                }
                if (maktx && lMaktx === maktx) {
                    if (tot != null && lTot != null && Math.abs(lTot - tot) < 0.02) return l;
                    best = best || l;
                }
            }
            return best;
        };
        return recs.map((r) => {
            const has = mapNum(r.purp ?? r.budget_per_price);
            if (has != null && has > 0) {
                return { ...r, purp: has, budget_per_price: has };
            }
            const line = findLine(r);
            const purp = line ? linePurp(line) : null;
            if (purp == null || purp <= 0) return r;
            return { ...r, purp, budget_per_price: purp };
        });
    }

    function applyPayload(payload) {
        payloadMeta = payload && typeof payload === 'object' ? payload : null;
        const lines = Array.isArray(payload?.all_cost_lines) && payload.all_cost_lines.length
            ? payload.all_cost_lines
            : (Array.isArray(payload?.cost_lines) ? payload.cost_lines : []);
        let all = Array.isArray(payload?.records) ? payload.records : [];
        all = enrichRecordsPurp(all, lines);
        records = all.filter((r) => String(r.row_kind || '').toLowerCase() !== 'footer');
        summary = payload?.summary && typeof payload.summary === 'object' ? payload.summary : null;
        itemsCache = T.buildAsideItems(records);
        fillMetrics(itemsCache);
        renderTable();
        syncActionButtons();
        void loadActivityFeed(cfg.startPo);
    }

    function renderTable() {
        const head = $('eveHead');
        const body = $('eveBody');
        if (!head || !body) return;
        head.innerHTML = T.buildHeadHtml(hiddenCols);
        if (!records.length) {
            body.innerHTML = `<tr class="eve-empty"><td colspan="${T.COLS.length}">No exiting view data for this PO.</td></tr>`;
            if ($('eveFoot')) $('eveFoot').hidden = true;
            if ($('eveRowCount')) $('eveRowCount').textContent = '0 rows';
            return;
        }
        const totals = T.footerTotals(records, records, cfg.startPo);
        const summaryHtml = T.buildSummaryHtml(totals, summary);
        const dataHtml = records.map((r, i) => T.buildRowHtml(r, i, records, cfg.startPo, hiddenCols)).join('');
        body.innerHTML = summaryHtml + dataHtml;
        if ($('eveFoot')) $('eveFoot').hidden = true;
        if ($('eveRowCount')) {
            $('eveRowCount').textContent = `${records.length} row${records.length === 1 ? '' : 's'}`;
        }
        if ($('eveHdrPo') && !$('eveHdrPo').matches(':focus')) {
            $('eveHdrPo').value = cfg.startPo;
        }
        document.title = `Exiting View · PO ${cfg.startPo}`;
        T.applyHiddenToTable($('eveTable'), hiddenCols);
    }

    function renderColMenu() {
        const menu = $('eveColMenu');
        if (!menu) return;
        menu.innerHTML = T.buildColMenuHtml(hiddenCols);
    }

    async function fetchValidateApi() {
        const params = new URLSearchParams({
            po: cfg.startPo,
            mat_cat: cfg.startMat || 'all',
            mode: 'validated',
            // Full validate — PDF document_sub_total + charges (not list_light)
            list_light: '0',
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
        const payload = json.data || json;
        if (Cache) Cache.setValidate(cfg.startPo, payload);
        return payload;
    }

    // Bulk list validate (list_light) also sets sub_total/grand_total but has no SGST/CGST/IGST;
    // document_sub_total is only present on the full validate that loads to_GST charges.
    function cacheHasPdfTotals(cached) {
        if (!cached || typeof cached !== 'object') return false;
        const s = cached.summary;
        if (!s || typeof s !== 'object') return false;
        return Number(s.document_sub_total || 0) > 0
            && s.charges && typeof s.charges === 'object';
    }

    async function loadPo(opts = {}) {
        const force = !!(opts && opts.force);
        if (!cfg.startPo) {
            window.location.href = cfg.existingUrl;
            return;
        }
        // List page already validated this PO. Show that result and do not check SAP again.
        if (!force) {
            const cached = Cache ? Cache.getValidate(cfg.startPo) : null;
            if (cached && Array.isArray(cached.records) && cached.records.length) {
                applyPayload(cached);
                return;
            }
        }
        if ($('eveBody')) {
            $('eveBody').innerHTML = `<tr class="eve-empty is-loading"><td colspan="${T.COLS.length}"><div class="eve-loading-cell" role="status" aria-live="polite"><span class="eve-orbit" aria-hidden="true"><i></i><i></i><i></i></span><strong>Loading Exiting view</strong><span class="eve-loading-dots" aria-hidden="true"><b></b><b></b><b></b></span><small>Validating PO costing…</small></div></td></tr>`;
        }
        if (force && window.evolvLoader?.show) window.evolvLoader.show();
        else if (force && window.showEvolvLoader) window.showEvolvLoader();
        try {
            const payload = await fetchValidateApi();
            applyPayload(payload);
        } catch (err) {
            records = [];
            itemsCache = [];
            if ($('eveBody')) {
                $('eveBody').innerHTML = `<tr class="eve-empty"><td colspan="${T.COLS.length}">${esc(err.message || 'Unable to load')}</td></tr>`;
            }
            if ($('eveRowCount')) $('eveRowCount').textContent = 'Error';
            syncActionButtons();
            setActivityLoading('—');
        } finally {
            if (window.evolvLoader?.hide) window.evolvLoader.hide();
            else if (window.hideEvolvLoader) window.hideEvolvLoader();
        }
    }

    // ---- Pass PO → Sales Orders List modal --------------------------------------------------
    // Per sale order: expandable table of PO value / budget / actual total grouped by material group.
    // Accept / Reject are tracked in the modal; Pass PO continues only when every sale order is accepted.
    const soState = new Map();   // so -> 'pending' | 'accepted' | 'rejected'
    const soOpen = new Set();    // expanded sale orders
    const soPicked = new Set();  // ticked (pending) sale orders

    function soMatGroupOf(r) {
        const fromCost = String(r.maktx || r.cost_description || '').split(':')[0].trim();
        const g = fromCost || String(r.matgroup || r.material_group || '').trim() || String(r.mat_desc || '').trim() || 'OTHERS';
        return g.toUpperCase();
    }

    function soGroups() {
        const bySo = new Map();
        (records || []).forEach((r) => {
            if (String(r.row_kind || '').toLowerCase() === 'footer') return;
            const so = String(r.salordno || r.sales_order || '').trim() || '—';
            if (!bySo.has(so)) bySo.set(so, new Map());
            const groups = bySo.get(so);
            const g = soMatGroupOf(r);
            if (!groups.has(g)) groups.set(g, []);
            groups.get(g).push(r);
        });
        return bySo;
    }

    /** CUM PO VALUE = SAP CumulativePO_QTY, once per PO item inside the material group. */
    function soCumPoValue(rows) {
        const seen = new Set();
        let sum = 0;
        (rows || []).forEach((r) => {
            const item = String(r.poitem || r.po_item || r.item || '').trim();
            const mat = String(r.material || '').trim();
            const key = `${item}|${mat}`;
            if (seen.has(key)) return;
            seen.add(key);
            const n = Number(r.CumulativePO_QTY ?? r.cumulative_po_qty);
            if (Number.isFinite(n)) sum += n;
        });
        return Number(sum.toFixed(2));
    }

    function soTableHtml(so, groups, accepted) {
        let sumCum = 0; let sumPo = 0; let sumBud = 0; let sumAct = 0;
        const rows = Array.from(groups.entries()).map(([name, groupRows]) => {
            const t = T.footerTotals(groupRows, records, cfg.startPo);
            const cum = soCumPoValue(groupRows);
            const po = Number(t.soWiseVal) || 0;
            const bud = Number(t.budgetTotal) || 0;
            const act = Number(t.actualTotal) || 0;
            sumCum += cum; sumPo += po; sumBud += bud; sumAct += act;
            return `<tr><td>${esc(name)}</td><td class="num">${T.money(cum)}</td><td class="num">${T.money(po)}</td>
                <td class="num">${T.money(bud)}</td><td class="num">${T.money(act)}</td><td class="c">${accepted ? 'Y' : 'N'}</td></tr>`;
        }).join('');
        return `<table class="eve-so-table">
            <thead><tr><th>MAT GROUP</th><th class="num">CUM PO VALUE</th><th class="num">CURR PO VAL</th>
                <th class="num">BUDGET TOTAL (INR)</th><th class="num">ACTUAL TOTAL (INR)</th><th class="c">STATUS</th></tr></thead>
            <tbody>${rows}</tbody>
            <tfoot><tr><td>TOTAL</td><td class="num">${T.money(sumCum)}</td><td class="num">${T.money(sumPo)}</td>
                <td class="num">${T.money(sumBud)}</td><td class="num">${T.money(sumAct)}</td><td class="c">${accepted ? 'Y' : 'N'}</td></tr></tfoot>
        </table>`;
    }

    function renderSoModal() {
        const list = $('eveSoList');
        if (!list) return;
        const bySo = soGroups();
        list.innerHTML = Array.from(bySo.entries()).map(([so, groups]) => {
            const st = soState.get(so) || 'pending';
            const open = soOpen.has(so);
            const badge = st === 'accepted' ? 'ACCEPTED' : (st === 'rejected' ? 'REJECTED' : 'PENDING');
            const body = open ? `<div class="eve-so-body">${soTableHtml(so, groups, st === 'accepted')}
                <div class="eve-so-actions">
                    <button type="button" class="eve-so-act is-accept" data-so-accept="${esc(so)}">ACCEPT</button>
                    <button type="button" class="eve-so-act is-reject" data-so-reject="${esc(so)}">REJECT</button>
                </div></div>` : '';
            return `<div class="eve-so-item is-${st}">
                <div class="eve-so-row">
                    <input type="checkbox" class="eve-so-pick" data-so-pick="${esc(so)}"${st === 'pending' ? '' : ' disabled'}${soPicked.has(so) && st === 'pending' ? ' checked' : ''}>
                    <i class="eve-so-doc" aria-hidden="true">&#128196;</i>
                    <strong class="eve-so-no">${esc(so)}</strong>
                    <span class="eve-so-badge is-${st}">${badge}</span>
                    <span class="eve-so-bar"></span>
                    <button type="button" class="eve-so-toggle" data-so-toggle="${esc(so)}" aria-expanded="${open}">${open ? '&minus;' : '+'}</button>
                </div>${body}</div>`;
        }).join('') || '<div class="eve-so-empty">No sales orders linked to this PO.</div>';

        const all = Array.from(bySo.keys());
        const pending = all.filter((so) => (soState.get(so) || 'pending') === 'pending');
        const accepted = all.filter((so) => soState.get(so) === 'accepted').length;
        const rejected = all.filter((so) => soState.get(so) === 'rejected').length;
        if ($('eveSoAll')) {
            $('eveSoAll').checked = pending.length > 0 && pending.every((so) => soPicked.has(so));
            $('eveSoAll').disabled = pending.length === 0;
        }
        if ($('eveSoAcceptSel')) $('eveSoAcceptSel').disabled = !pending.some((so) => soPicked.has(so));
        if ($('eveSoSummary')) {
            $('eveSoSummary').textContent = `${accepted} accepted · ${pending.length} pending · ${rejected} rejected`;
        }
        if ($('eveSoProceed')) $('eveSoProceed').disabled = !(all.length > 0 && accepted === all.length);
    }

    function openSoModal(expandAll) {
        const modal = $('eveSoModal');
        if (!modal) { window.open(workbenchUrl('pass'), 'evePassEsign'); return; }
        soState.clear(); soOpen.clear(); soPicked.clear();
        if (expandAll) {
            soGroups().forEach((_groups, so) => soOpen.add(so));
        }
        if ($('eveSoPo')) $('eveSoPo').textContent = cfg.startPo || '—';
        renderSoModal();
        modal.hidden = false;
        document.body.classList.add('eve-so-open');
    }

    function closeSoModal() {
        const modal = $('eveSoModal');
        if (modal) modal.hidden = true;
        document.body.classList.remove('eve-so-open');
    }

    function bindSoModal() {
        const modal = $('eveSoModal');
        if (!modal) return;
        modal.addEventListener('click', (e) => {
            if (e.target.closest('[data-so-close]')) { closeSoModal(); return; }
            const tog = e.target.closest('[data-so-toggle]');
            if (tog) {
                const so = tog.getAttribute('data-so-toggle');
                if (soOpen.has(so)) soOpen.delete(so); else soOpen.add(so);
                renderSoModal();
                return;
            }
            const acc = e.target.closest('[data-so-accept]');
            if (acc) {
                const so = acc.getAttribute('data-so-accept');
                soState.set(so, 'accepted'); soPicked.delete(so);
                renderSoModal();
                return;
            }
            const rej = e.target.closest('[data-so-reject]');
            if (rej) {
                const so = rej.getAttribute('data-so-reject');
                soState.set(so, 'rejected'); soPicked.delete(so);
                renderSoModal();
            }
        });
        modal.addEventListener('change', (e) => {
            const pick = e.target.closest('[data-so-pick]');
            if (pick) {
                const so = pick.getAttribute('data-so-pick');
                if (pick.checked) soPicked.add(so); else soPicked.delete(so);
                renderSoModal();
                return;
            }
            if (e.target.id === 'eveSoAll') {
                const on = e.target.checked;
                soGroups().forEach((_g, so) => {
                    if ((soState.get(so) || 'pending') !== 'pending') return;
                    if (on) soPicked.add(so); else soPicked.delete(so);
                });
                renderSoModal();
            }
        });
        $('eveSoAcceptSel')?.addEventListener('click', () => {
            Array.from(soPicked).forEach((so) => {
                if ((soState.get(so) || 'pending') === 'pending') soState.set(so, 'accepted');
            });
            soPicked.clear();
            renderSoModal();
        });
        $('eveSoProceed')?.addEventListener('click', () => {
            if ($('eveSoProceed').disabled) return;
            closeSoModal();
            // Keep window.opener so Approve can close e-sign tab and return here → Classic list
            window.open(workbenchUrl('pass'), 'evePassEsign');
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.hidden) closeSoModal();
        });
    }

    // ---- Mapping Required → map a PO item to a zCOST costing line -----------------------------
    // Saves through purchase-order/manual-map (same table as PO Sale Costing "Map Costing"),
    // then reloads the validate payload so every sale-order row of the item turns Valid / Review.
    let mapRow = null;       // PO row being mapped
    let mapLines = null;     // all zCOST lines of this PO (fetched once per page load)
    let mapCands = [];       // candidate lines currently listed
    let mapPick = -1;        // selected candidate index

    const mapNum = (v) => {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(String(v).replace(/,/g, ''));
        return Number.isFinite(n) ? n : null;
    };
    const mapDigits = (v) => String(v || '').replace(/\D/g, '');
    const mapQuoteOf = (l) => mapDigits(l.quotation_no || l.costing_quotation_no || l.parent_quotation_no);
    const mapZsec = (l) => {
        const z = String(l.zsection || '').trim();
        if (!z) return String(l.section || '—');
        const up = z.toUpperCase();
        if (up === 'LINNING' || up === 'LINING') return 'Lining';
        return z.charAt(0).toUpperCase() + z.slice(1).toLowerCase();
    };
    const mapFmt = (v, d = 4) => {
        const n = mapNum(v);
        return n === null ? '—' : n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: d });
    };

    function mapWantSheet(r) {
        const g = String(r?.matgroup || r?.material_group || '').toUpperCase();
        const d = String(r?.mat_desc || r?.material_desc || r?.description || '').toUpperCase();
        return (/FABRIC|FAB/.test(g) || /\bFABRIC\b/.test(`${g} ${d}`)) ? 'Fabric' : 'Trim';
    }

    function mapRowQuote(r) {
        return mapDigits(r?.costing_quotation_no || r?.matched_quotation || r?.customer_quotation || r?.quotation);
    }

    function mapRemark(r, line) {
        const mat = String(r.material || '').trim().toUpperCase();
        const item = String(line.item || line.material || '').trim().toUpperCase();
        const poDesc = String(r.mat_desc || r.material_desc || '').trim().toUpperCase();
        const costDesc = String(line.maktx || line.description || '').trim().toUpperCase();
        if (mat && item && (mat === item || item.includes(mat) || mat.includes(item))) return 'Exact material code match';
        if (poDesc && costDesc && (poDesc === costDesc || costDesc.includes(poDesc.slice(0, 24)) || poDesc.includes(costDesc.slice(0, 24)))) {
            return 'Exact description match';
        }
        return `Same section (${line.section || mapZsec(line)})`;
    }

    function mapLineKey(line, i) {
        return [
            String(line.quotation_no || ''), String(line.so_item || ''), String(line.line_no || ''),
            String(line.item || ''), String(line.maktx || line.description || ''), String(i),
        ].join('|');
    }

    function mapBudgetPerGmt(line) {
        const tot = mapNum(line?.total_inr);
        if (tot !== null && tot > 0) return Math.round(tot * 10000) / 10000;
        return mapNum(line?.budget_per_gmt) ?? mapNum(line?.rate) ?? null;
    }

    function mapCandidates() {
        const r = mapRow;
        const q = String($('eveMapSearch')?.value || '').trim().toLowerCase();
        const allQuote = !!$('eveMapAllQuote')?.checked;
        const wantSheet = mapWantSheet(r).toLowerCase();
        const wantQuote = mapRowQuote(r);
        let list = (mapLines || []).filter((line) => {
            const sheet = String(line.section || '').toLowerCase();
            if (sheet === 'packing' || sheet === 'special') return false;      // invoice sheets never map
            if (/^packing$/i.test(String(line.zsection || '').trim())) return false;
            if (sheet && sheet !== wantSheet) return false;
            if (!allQuote && wantQuote) {
                const lq = mapQuoteOf(line);
                if (lq && lq !== wantQuote) return false;
            }
            return true;
        });
        if (q) {
            list = list.filter((line) => [
                line.item, line.material, line.maktx, line.description, line.quotation_no,
                line.section, line.zsection, line.total_inr,
            ].join(' ').toLowerCase().includes(q));
        }
        // Exact matches first
        const rank = (line) => {
            const t = mapRemark(r, line);
            return /Exact material/.test(t) ? 0 : (/Exact desc/.test(t) ? 1 : 2);
        };
        return list.map((line, i) => ({ line, i, rank: rank(line) }))
            .sort((a, b) => (a.rank - b.rank) || (a.i - b.i))
            .map((x) => x.line)
            .slice(0, 150);
    }

    function renderMapList() {
        const box = $('eveMapList');
        if (!box || !mapRow) return;
        mapCands = mapCandidates();
        if (mapPick >= mapCands.length) mapPick = -1;
        if (!mapCands.length) {
            box.innerHTML = '<div class="eve-map-empty">No zCOST lines match. Clear the search or tick “All quotations”.</div>';
        } else {
            box.innerHTML = mapCands.map((line, i) => {
                const desc = String(line.maktx || line.description || '').trim() || '—';
                const item = String(line.item || line.material || '—');
                const remark = mapRemark(mapRow, line);
                return `<label class="eve-map-row${i === mapPick ? ' is-active' : ''}${/Exact/.test(remark) ? ' is-exact' : ''}" data-i="${i}">
                    <span><input type="radio" name="eveMapPick" value="${i}"${i === mapPick ? ' checked' : ''}></span>
                    <span title="${esc(mapQuoteOf(line))}">${esc(mapQuoteOf(line) || '—')}</span>
                    <span class="is-item" title="${esc(item)}">${esc(item)}</span>
                    <span><span class="eve-map-chip">${esc(mapZsec(line))}</span></span>
                    <span class="is-desc" title="${esc(desc)}">${esc(desc)}</span>
                    <span class="num">${esc(mapFmt(line.total_inr))}</span>
                    <span class="num">${esc(mapFmt(line.gross))}</span>
                    <span>${esc(String(line.unit || line.buom || line.uom || line.wid_siz || '—'))}</span>
                    <span class="is-remark">${esc(remark)}</span>
                </label>`;
            }).join('');
        }
        if ($('eveMapApply')) $('eveMapApply').disabled = mapPick < 0;
    }

    async function ensureMapLines() {
        if (Array.isArray(mapLines) && mapLines.length) return mapLines;
        let src = payloadMeta?.all_cost_lines || payloadMeta?.cost_lines;
        if (!Array.isArray(src) || !src.length) {
            // Cached payload is slim (no costing lines) → fetch the full validate once
            const fresh = await fetchValidateApi();
            src = fresh?.all_cost_lines || fresh?.cost_lines || [];
        }
        mapLines = Array.isArray(src) ? src : [];
        return mapLines;
    }

    function closeMapModal() {
        const m = $('eveMapModal');
        if (m) m.hidden = true;
        document.body.classList.remove('eve-so-open');
        mapRow = null;
        mapPick = -1;
    }

    async function openMapModal(idx) {
        const r = records[idx];
        if (!r) return;
        if (isApprovedStatus()) {
            toast('PO is Approved — use PORTAL REVERT before changing the mapping', false);
            return;
        }
        if (window.evolvLoader?.show) window.evolvLoader.show();
        try {
            await ensureMapLines();
        } catch (err) {
            toast(err.message || 'Could not load zCOST lines', false);
            return;
        } finally {
            if (window.evolvLoader?.hide) window.evolvLoader.hide();
        }
        mapRow = r;
        mapPick = -1;
        const item = String(r.poitem || r.po_item || r.item || '').replace(/^0+/, '') || '—';
        const desc = String(r.mat_desc || r.material_desc || r.description || '—');
        if ($('eveMapCtx')) {
            $('eveMapCtx').innerHTML = `
                <span><b>PO</b> ${esc(cfg.startPo)}</span>
                <span><b>Item</b> ${esc(item)}</span>
                <span><b>Material</b> ${esc(r.material || '—')}</span>
                <span class="is-wide"><b>Description</b> ${esc(desc)}</span>
                <span><b>Group</b> ${esc(r.matgroup || r.material_group || '—')}</span>
                <span><b>Quotation</b> ${esc(mapRowQuote(r) || '—')}</span>`;
        }
        if ($('eveMapSearch')) $('eveMapSearch').value = '';
        if ($('eveMapAllQuote')) $('eveMapAllQuote').checked = false;
        if ($('eveMapNote')) {
            const cur = String(r.matched_cost_item || r.cost_description || r.cost_item || r.zcost_item || r.costing_item_no || '').trim();
            $('eveMapNote').textContent = r.manual_match
                ? `Currently mapped manually${cur ? ' to ' + cur : ''} · pick another line to change, or remove the mapping.`
                : 'Saved for all users · applies to every sale-order row of this PO item.';
        }
        if ($('eveMapRemove')) $('eveMapRemove').hidden = !r.manual_match;
        const m = $('eveMapModal');
        if (m) m.hidden = false;
        document.body.classList.add('eve-so-open');
        renderMapList();
        $('eveMapSearch')?.focus();
    }

    async function saveMapping() {
        if (!mapRow || mapPick < 0 || !mapCands[mapPick]) return;
        const line = mapCands[mapPick];
        const r = mapRow;
        const payload = {
            purchase_order: cfg.startPo,
            po_item: String(r.poitem || r.po_item || r.item || ''),
            material: String(r.material || ''),
            po_desc: String(r.mat_desc || r.material_desc || r.description || ''),
            mat_cat: cfg.startMat || 'all',
            quotation_no: String(line.quotation_no || line.costing_quotation_no || mapRowQuote(r) || ''),
            zcost_item: String(line.item || ''),
            maktx: String(line.maktx || line.description || ''),
            zsection: String(line.zsection || line.section || ''),
            total_inr: mapNum(line.total_inr),
            gross: mapNum(line.gross),
            purp: mapNum(line.purp),
            budget_per_price: mapNum(line.purp ?? line.budget_per_price),
            currency: String(line.currency || 'INR'),
            convr: mapNum(line.convr),
            unit: String(line.unit || r.buom || ''),
            line_no: String(line.line_no || ''),
            matched_line_key: mapLineKey(line, mapLines.indexOf(line)),
            budget_cost_per_gmt: mapBudgetPerGmt(line),
            budget_cost_per_piece: mapNum(line.total_inr),
            cost_description: String(line.maktx || line.description || ''),
        };
        const btn = $('eveMapApply');
        if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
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
            closeMapModal();
            toast('Mapping saved');
            if (Cache && Cache.removeValidate) Cache.removeValidate(cfg.startPo);
            await loadPo({ force: true });
        } catch (err) {
            toast(err.message || 'Could not save mapping', false);
        } finally {
            if (btn) { btn.textContent = 'Save mapping'; btn.disabled = mapPick < 0; }
        }
    }

    async function removeMapping() {
        if (!mapRow) return;
        const r = mapRow;
        if (!window.confirm('Remove the manual mapping for this PO item?\nThe row will go back to auto-match (or Mapping Required).')) return;
        const btn = $('eveMapRemove');
        if (btn) { btn.disabled = true; btn.textContent = 'Removing…'; }
        try {
            const res = await fetch(cfg.manualMapDeleteUrl, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    purchase_order: cfg.startPo,
                    po_item: String(r.poitem || r.po_item || r.item || ''),
                    material: String(r.material || ''),
                    po_desc: String(r.mat_desc || r.material_desc || r.description || ''),
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || `HTTP ${res.status}`);
            }
            closeMapModal();
            toast(json.message || 'Mapping removed');
            if (Cache && Cache.removeValidate) Cache.removeValidate(cfg.startPo);
            await loadPo({ force: true });
        } catch (err) {
            toast(err.message || 'Could not remove mapping', false);
        } finally {
            if (btn) { btn.textContent = 'Remove mapping'; btn.disabled = false; }
        }
    }

    // ── Mapping Log ──────────────────────────────────────────────
    let logRows = [];

    function logWhen(v) {
        const s = String(v || '').replace('T', ' ');
        return s.length > 19 ? s.slice(0, 19) : s;
    }

    function logLine(q, item, desc, total) {
        if (!item && !desc && !q) return '<span class="eve-log-none">—</span>';
        const t = (total === null || total === undefined || total === '') ? '' : ` · ₹${mapFmt(total)}`;
        return `<b>${esc(item || '—')}</b>${q ? ` <i>Q${esc(q)}</i>` : ''}<br><span>${esc(desc || '')}${esc(t)}</span>`;
    }

    function renderLog() {
        const box = $('eveLogList');
        if (!box) return;
        const q = String($('eveLogSearch')?.value || '').trim().toLowerCase();
        const list = logRows.filter((x) => !q || Object.values(x).join(' ').toLowerCase().includes(q));
        if (!list.length) {
            box.innerHTML = `<div class="eve-map-empty">${logRows.length ? 'No log rows match the search.' : 'No mapping changes logged for this PO yet.'}</div>`;
        } else {
            box.innerHTML = list.map((x) => {
                const act = String(x.action || '').toUpperCase();
                const label = act === 'MAP' ? 'Mapped'
                    : (act === 'CHANGE' ? 'Changed'
                        : (act === 'REMOVE' ? 'Removed'
                            : (act === 'CURRENT' ? 'Saved' : act)));
                return `<div class="eve-log-row">
                    <span>${esc(logWhen(x.acted_at))}</span>
                    <span>${esc(x.acted_by || '—')}</span>
                    <span><span class="eve-log-act is-${esc(act.toLowerCase())}">${esc(label)}</span></span>
                    <span title="${esc(x.po_desc || '')}"><b>${esc(String(x.po_item || '').replace(/^0+/, '') || '—')}</b><br><span>${esc(x.po_desc || x.material || '')}</span></span>
                    <span>${logLine(x.old_quotation_no, x.old_zcost_item, x.old_maktx, x.old_total_inr)}</span>
                    <span>${logLine(x.new_quotation_no, x.new_zcost_item, x.new_maktx, x.new_total_inr)}</span>
                </div>`;
            }).join('');
        }
        if ($('eveLogNote')) $('eveLogNote').textContent = `${list.length} of ${logRows.length} log row(s) · PO ${cfg.startPo}`;
    }

    async function openLogModal() {
        const m = $('eveLogModal');
        if (!m) return;
        m.hidden = false;
        document.body.classList.add('eve-so-open');
        if ($('eveLogList')) $('eveLogList').innerHTML = '<div class="eve-map-empty">Loading…</div>';
        try {
            // data-* is absolute (/sap_reports/existing-view/manual-map-log); relative fallback → sibling of exiting
            const logUrl = new URL(cfg.manualMapLogUrl || 'manual-map-log', window.location.href);
            logUrl.searchParams.set('po', cfg.startPo);
            logUrl.searchParams.set('limit', '500');
            const res = await fetch(logUrl.toString(), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                const msg = json.message || json.error || `HTTP ${res.status}`;
                throw new Error(res.status === 404
                    ? 'Mapping Log API not found — restart Apache / hard-refresh (Ctrl+F5).'
                    : msg);
            }
            logRows = Array.isArray(json.data?.log) ? json.data.log : [];
            renderLog();
        } catch (err) {
            if ($('eveLogList')) $('eveLogList').innerHTML = `<div class="eve-map-empty">${esc(err.message || 'Could not load log')}</div>`;
        }
    }

    function closeLogModal() {
        const m = $('eveLogModal');
        if (m) m.hidden = true;
        document.body.classList.remove('eve-so-open');
    }

    function bindLogModal() {
        const modal = $('eveLogModal');
        if (!modal) return;
        $('eveMapLogBtn')?.addEventListener('click', () => void openLogModal());
        modal.addEventListener('click', (e) => {
            if (e.target.closest('[data-log-close]')) closeLogModal();
        });
        $('eveLogRefresh')?.addEventListener('click', () => void openLogModal());
        $('eveLogSearch')?.addEventListener('input', renderLog);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.hidden) closeLogModal();
        });
    }

    function bindMapModal() {
        const modal = $('eveMapModal');
        if (!modal) return;
        bindLogModal();
        $('eveMapRemove')?.addEventListener('click', () => void removeMapping());
        modal.addEventListener('click', (e) => {
            if (e.target.closest('[data-map-close]')) closeMapModal();
        });
        modal.addEventListener('change', (e) => {
            if (e.target.name !== 'eveMapPick') return;
            mapPick = Number(e.target.value);
            modal.querySelectorAll('.eve-map-row').forEach((el) => {
                el.classList.toggle('is-active', Number(el.getAttribute('data-i')) === mapPick);
            });
            if ($('eveMapApply')) $('eveMapApply').disabled = mapPick < 0;
        });
        modal.addEventListener('dblclick', (e) => {
            if (e.target.closest('.eve-map-row')) void saveMapping();
        });
        $('eveMapSearch')?.addEventListener('input', () => {
            clearTimeout($('eveMapSearch')._t);
            $('eveMapSearch')._t = setTimeout(() => { mapPick = -1; renderMapList(); }, 120);
        });
        $('eveMapAllQuote')?.addEventListener('change', () => { mapPick = -1; renderMapList(); });
        $('eveMapApply')?.addEventListener('click', () => void saveMapping());
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.hidden) closeMapModal();
        });
        // Status cell → Map / Re-map button
        $('eveBody')?.addEventListener('click', (e) => {
            const btn = e.target.closest('button.eve-map-btn[data-map-idx]');
            if (!btn) return;
            e.preventDefault();
            void openMapModal(Number(btn.getAttribute('data-map-idx')));
        });
    }

    function closeStatusModal() {
        const modal = $('eveStatusModal');
        if (modal) modal.hidden = true;
    }

    function openStatusModal(idx) {
        const modal = $('eveStatusModal');
        const row = records[idx];
        if (!modal || !row || typeof T.statusReason !== 'function') return;
        const info = T.statusReason(row, records, cfg.startPo);
        const badge = $('eveStatusBadge');
        if (badge) {
            badge.textContent = info.title || 'Status';
            badge.className = `eve-badge ${info.key === 'ok' ? 'is-valid' : (info.key === 'mapping' ? 'is-mapping' : 'is-review')}`;
        }
        if ($('eveStatusTitle')) $('eveStatusTitle').textContent = 'Status reason';
        if ($('eveStatusReason')) $('eveStatusReason').textContent = info.reason || '';
        modal.classList.toggle('is-valid', info.key === 'ok');
        modal.classList.toggle('is-review', info.key === 'review');
        const checks = $('eveStatusChecks');
        if (checks) {
            checks.innerHTML = (info.checks || []).map((item) => (
                `<div class="eve-status-check ${item.pass ? 'is-pass' : 'is-fail'}">
                    <span class="eve-status-mark" aria-hidden="true">${item.pass ? '✓' : '!'}</span>
                    <span class="eve-status-copy">
                        <strong>${esc(item.label)}</strong>
                        <span>${esc(item.detail)}</span>
                    </span>
                    <span class="eve-status-result">${item.pass ? 'Pass' : 'Fail'}</span>
                </div>`
            )).join('');
        }
        modal.hidden = false;
    }

    function bindStatusModal() {
        const modal = $('eveStatusModal');
        if (!modal || modal._bound) return;
        modal._bound = true;
        modal.addEventListener('click', (e) => {
            if (e.target.closest('[data-status-close]')) closeStatusModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.hidden) closeStatusModal();
        });
        $('eveBody')?.addEventListener('click', (e) => {
            const btn = e.target.closest('button.eve-badge[data-status-idx]');
            if (!btn) return;
            e.preventDefault();
            openStatusModal(Number(btn.getAttribute('data-status-idx')));
        });
    }

    function hideColTip() {
        const tip = $('eveColTip');
        if (tip) tip.hidden = true;
    }

    function showColTip(th) {
        const text = th.getAttribute('data-col-tip') || '';
        if (!text) { hideColTip(); return; }
        let tip = $('eveColTip');
        if (!tip) {
            tip = document.createElement('div');
            tip.id = 'eveColTip';
            tip.className = 'eve-col-tip';
            tip.setAttribute('role', 'tooltip');
            document.body.appendChild(tip);
        }
        tip.textContent = text;
        tip.hidden = false;
        const rect = th.getBoundingClientRect();
        const tipRect = tip.getBoundingClientRect();
        let left = rect.left;
        if (left + tipRect.width > window.innerWidth - 8) left = window.innerWidth - tipRect.width - 8;
        if (left < 8) left = 8;
        let top = rect.bottom + 6;
        if (top + tipRect.height > window.innerHeight - 8) top = rect.top - tipRect.height - 6;
        tip.style.left = `${Math.round(left)}px`;
        tip.style.top = `${Math.round(top)}px`;
    }

    function bindColTips() {
        const table = $('eveTable');
        if (!table || table.dataset.colTipBound === '1') return;
        table.dataset.colTipBound = '1';
        table.addEventListener('mouseover', (e) => {
            const th = e.target.closest('th.eve-head-name');
            if (!th || !table.contains(th)) return;
            showColTip(th);
        });
        table.addEventListener('mouseout', (e) => {
            const th = e.target.closest('th.eve-head-name');
            if (!th) return;
            const next = e.relatedTarget;
            if (next && th.contains(next)) return;
            hideColTip();
        });
        $('eveTableScroll')?.addEventListener('scroll', hideColTip, { passive: true });
        window.addEventListener('scroll', hideColTip, { passive: true });
    }

    function bind() {
        bindMapModal();
        bindStatusModal();
        bindColTips();
        $('eveColBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            const menu = $('eveColMenu');
            if (!menu) return;
            const open = menu.hidden;
            menu.hidden = !open;
            if (open) renderColMenu();
        });
        $('eveColMenu')?.addEventListener('change', (e) => {
            const input = e.target.closest('input[data-col-id]');
            if (!input) return;
            const id = input.getAttribute('data-col-id');
            const set = new Set(hiddenCols);
            if (input.checked) set.delete(id);
            else set.add(id);
            hiddenCols = Array.from(set);
            T.saveHidden(hiddenCols);
            renderTable();
            renderColMenu();
        });
        $('eveColMenu')?.addEventListener('click', (e) => {
            const actionBtn = e.target.closest('[data-col-action]');
            if (!actionBtn) return;
            e.preventDefault();
            e.stopPropagation();
            const action = actionBtn.getAttribute('data-col-action');
            if (action === 'select-all') {
                hiddenCols = [];
            } else if (action === 'clear-all') {
                // Keep at least one column visible so the table does not collapse
                const keep = T.COLS[0]?.id || 'pono';
                hiddenCols = T.COLS.map((c) => c.id).filter((id) => id !== keep);
            } else {
                return;
            }
            T.saveHidden(hiddenCols);
            renderTable();
            renderColMenu();
        });
        document.addEventListener('click', (e) => {
            const dd = $('eveColDropdown');
            const menu = $('eveColMenu');
            if (!dd || !menu || menu.hidden) return;
            if (!dd.contains(e.target)) menu.hidden = true;
        });

        $('eveHeaderForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            runHeaderSearch();
        });
        $('eveHdrSearchBtn')?.addEventListener('click', (e) => {
            e.preventDefault();
            runHeaderSearch();
        });
        $('eveHdrPo')?.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            runHeaderSearch();
        });
        const setFullscreen = (on) => {
            document.body.classList.toggle('eve-is-fullscreen', on);
            const btn = $('eveFullscreenBtn');
            if (btn) {
                btn.setAttribute('aria-pressed', String(on));
                btn.title = on ? 'Exit full screen' : 'Full screen';
            }
            if ($('eveFullscreenIco')) $('eveFullscreenIco').textContent = on ? 'fullscreen_exit' : 'fullscreen';
            if ($('eveFullscreenTxt')) $('eveFullscreenTxt').textContent = on ? 'Exit full screen' : 'Full screen';
        };
        $('eveFullscreenBtn')?.addEventListener('click', () => {
            const on = !document.body.classList.contains('eve-is-fullscreen');
            setFullscreen(on);
            // Browser fullscreen on the whole page so body-level popups / modals stay visible
            if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else if (!on && document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        });
        document.addEventListener('fullscreenchange', () => {
            if (!document.fullscreenElement && document.body.classList.contains('eve-is-fullscreen')) {
                setFullscreen(false);
            }
        });

        $('eveSalesBtn')?.addEventListener('click', () => {
            if (!cfg.startPo || $('eveSalesBtn')?.disabled) return;
            openSoModal(true);
        });
        $('eveOpenPdfBtn')?.addEventListener('click', () => {
            if (!cfg.startPo) return;
            window.open(pdfHref(), '_blank', 'noopener');
        });
        $('eveSentBtn')?.addEventListener('click', () => {
            if (!cfg.startPo) return;
            openSentPanel();
        });
        $('eveRemarksBtn')?.addEventListener('click', () => {
            if (!cfg.startPo) return;
            $('eveRemarksPanel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            const ta = $('eveValidateRemarks');
            if (ta && !ta.disabled) {
                setActiveRemarksTa(ta);
                openComposeUi(ta);
                ta.focus();
            } else {
                openRemarksPanel();
            }
        });
        $('eveRemarksHideDetails')?.addEventListener('click', () => {
            const feed = $('eveHistoryBody');
            const btn = $('eveRemarksHideDetails');
            if (!feed || !btn) return;
            const compact = feed.classList.toggle('is-compact');
            feed.hidden = compact;
            btn.textContent = compact ? 'Show' : 'Hide';
            btn.title = compact ? 'Show activity details' : 'Hide activity details';
        });
        $('eveAuditBtn')?.addEventListener('click', () => {
            if (!cfg.startPo) return;
            openAuditPanel();
        });
        $('eveAuditClose')?.addEventListener('click', () => closeAuditPanel());
        $('eveAuditBackdrop')?.addEventListener('click', () => closeAuditPanel());
        $('eveAuditHideDetails')?.addEventListener('click', () => {
            const feed = $('eveAuditBody');
            const btn = $('eveAuditHideDetails');
            if (!feed || !btn) return;
            const compact = feed.classList.toggle('is-compact');
            feed.hidden = compact;
            btn.textContent = compact ? 'Show' : 'Hide';
            btn.title = compact ? 'Show audit details' : 'Hide audit details';
        });
        $('evePassBtn')?.addEventListener('click', () => {
            if (!cfg.canPass || !cfg.startPo || $('evePassBtn')?.disabled) return;
            openSoModal();
        });
        bindSoModal();
        $('evePortalRevertBtn')?.addEventListener('click', () => {
            void portalRevertPo();
        });

        window.addEventListener('message', (ev) => {
            let data = ev?.data;
            if (typeof data === 'string') {
                try { data = JSON.parse(data); } catch (_) { data = null; }
            }
            if (data && data.type === 'psc-po-approved') {
                onPoApprovedFromPass(data.po);
            }
        });
        window.addEventListener('storage', (ev) => {
            if (ev.key !== 'psc-po-approved' || !ev.newValue) return;
            try {
                const data = JSON.parse(ev.newValue);
                if (data && data.type === 'psc-po-approved') onPoApprovedFromPass(data.po);
            } catch (_) { /* ignore */ }
        });
        try {
            if (typeof BroadcastChannel !== 'undefined') {
                const ch = new BroadcastChannel('psc-po-approved');
                ch.addEventListener('message', (ev) => {
                    const data = ev?.data;
                    if (data && data.type === 'psc-po-approved') onPoApprovedFromPass(data.po);
                });
            }
        } catch (_) { /* ignore */ }

        // Remarks drawer (same-page — do not navigate to purchase-order)
        $('pcwValidateClose')?.addEventListener('click', () => {
            hideMentionMenu();
            closeOffcanvas('pcwValidateModal');
        });
        $('pcwValidateBackdrop')?.addEventListener('click', () => {
            hideMentionMenu();
            closeOffcanvas('pcwValidateModal');
        });
        const bindRemarksCompose = (ta, opts) => {
            if (!ta) return;
            ta.addEventListener('focus', () => {
                setActiveRemarksTa(ta);
                openComposeUi(ta);
            });
            ta.addEventListener('input', () => {
                setActiveRemarksTa(ta);
                scheduleMentionLookup();
            });
            ta.addEventListener('keydown', (e) => {
                setActiveRemarksTa(ta);
                const menu = mentionMenuFor(ta);
                const menuOpen = menu && !menu.hidden && mentionUsers.length;
                if (menuOpen && e.key === 'ArrowDown') {
                    e.preventDefault();
                    moveMentionActive(1);
                    return;
                }
                if (menuOpen && e.key === 'ArrowUp') {
                    e.preventDefault();
                    moveMentionActive(-1);
                    return;
                }
                if (menuOpen && (e.key === 'Enter' || e.key === 'Tab') && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault();
                    acceptActiveMention();
                    return;
                }
                if (menuOpen && e.key === 'Escape') {
                    e.preventDefault();
                    hideMentionMenu();
                    return;
                }
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void saveRemark(ta);
                }
            });
            $(opts.cancelId)?.addEventListener('click', () => {
                hideMentionMenu();
                resetComposeUi(ta);
            });
            $(opts.saveId)?.addEventListener('click', () => void saveRemark(ta));
            $(opts.menuId)?.addEventListener('mousedown', (e) => {
                const opt = e.target.closest('.pcw-mention-option');
                if (!opt) return;
                e.preventDefault();
                setActiveRemarksTa(ta);
                insertMention(opt.getAttribute('data-username'));
            });
        };

        bindRemarksCompose($('pcwValidateRemarks'), {
            cancelId: 'pcwValidateCancel',
            saveId: 'pcwValidateSave',
            menuId: 'pcwMentionMenu',
        });
        bindRemarksCompose($('eveValidateRemarks'), {
            cancelId: 'eveValidateCancel',
            saveId: 'eveValidateSave',
            menuId: 'eveMentionMenu',
        });
        document.addEventListener('click', (e) => {
            if (e.target.closest('#pcwActivityCompose')
                || e.target.closest('#pcwMentionMenu')
                || e.target.closest('#eveActivityCompose')
                || e.target.closest('#eveMentionMenu')) return;
            hideMentionMenu();
        });
        $('pcwActivityHideDetails')?.addEventListener('click', () => {
            const feed = $('pcwHistoryBody');
            const btn = $('pcwActivityHideDetails');
            if (!feed || !btn) return;
            const compact = feed.classList.toggle('is-compact');
            feed.hidden = compact;
            btn.textContent = compact ? 'Show' : 'Hide';
            btn.title = compact ? 'Show activity details' : 'Hide activity details';
        });

        // Sent modal (same-page)
        $('pcwSentClose')?.addEventListener('click', () => closeSentPanel());
        $('pcwSentCancel')?.addEventListener('click', () => closeSentPanel());
        $('pcwSentBackdrop')?.addEventListener('click', () => closeSentPanel());
        $('pcwSentSubmit')?.addEventListener('click', () => void submitSentMail());
        $('pcwSentUserClear')?.addEventListener('click', () => clearSentUser());
        $('pcwSentUserSearch')?.addEventListener('focus', () => renderSentUserList($('pcwSentUserSearch')?.value || ''));
        $('pcwSentUserSearch')?.addEventListener('input', () => {
            clearTimeout($('pcwSentUserSearch')._eveTimer);
            $('pcwSentUserSearch')._eveTimer = setTimeout(() => {
                renderSentUserList($('pcwSentUserSearch')?.value || '');
            }, 120);
        });
        $('pcwSentUserList')?.addEventListener('click', (e) => {
            const opt = e.target.closest('.pcw-sent-combo-option');
            if (!opt) return;
            setSentUser({
                id: opt.getAttribute('data-id') || '',
                username: opt.getAttribute('data-username') || '',
                email: opt.getAttribute('data-email') || '',
            });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if ($('eveFormulaPop') && !$('eveFormulaPop').hidden) {
                closeFormulaPop();
                return;
            }
            if ($('pcwValidateModal') && !$('pcwValidateModal').hidden) closeOffcanvas('pcwValidateModal');
            if ($('pcwSentModal') && !$('pcwSentModal').hidden) closeSentPanel();
        });

        // Value click → SAP column / formula detail pop (same as Released PO)
        $('eveBody')?.addEventListener('click', (e) => {
            const chargeBtn = e.target.closest('button.pcw-formula-cell[data-charge]');
            if (chargeBtn) {
                e.preventDefault();
                if (chargeBtn.classList.contains('is-active') && $('eveFormulaPop') && !$('eveFormulaPop').hidden) {
                    closeFormulaPop();
                    return;
                }
                const key = chargeBtn.getAttribute('data-charge') || '';
                const amount = Number(chargeBtn.getAttribute('data-amount')) || 0;
                if (typeof T.explainCharge === 'function') {
                    showFormulaPop(T.explainCharge(key, amount, summary, records, cfg.startPo), key, chargeBtn);
                }
                return;
            }
            const btn = e.target.closest('button.pcw-formula-cell[data-explain]');
            if (!btn) return;
            e.preventDefault();
            const key = btn.getAttribute('data-explain') || '';
            const idx = Number(btn.getAttribute('data-idx'));
            const row = records[idx];
            if (!key || !row) return;
            if (btn.classList.contains('is-active') && $('eveFormulaPop') && !$('eveFormulaPop').hidden) {
                closeFormulaPop();
                return;
            }
            openFormulaPop(key, row, btn);
        });
        $('eveFormulaClose')?.addEventListener('click', () => closeFormulaPop());
        document.addEventListener('click', (e) => {
            const pop = $('eveFormulaPop');
            if (!pop || pop.hidden) return;
            if (e.target.closest('#eveFormulaPop') || e.target.closest('button.pcw-formula-cell')) return;
            closeFormulaPop();
        });
        window.addEventListener('resize', () => {
            if (formulaAnchor && $('eveFormulaPop') && !$('eveFormulaPop').hidden) {
                positionFormulaPop(formulaAnchor);
            }
        });
        $('eveTableScroll')?.addEventListener('scroll', () => {
            if (formulaAnchor && $('eveFormulaPop') && !$('eveFormulaPop').hidden) {
                positionFormulaPop(formulaAnchor);
            }
        }, { passive: true });
    }

    function closeFormulaPop() {
        const pop = $('eveFormulaPop');
        if (pop) pop.hidden = true;
        document.querySelectorAll('.eve-table .pcw-formula-cell.is-active').forEach((el) => {
            el.classList.remove('is-active');
        });
        formulaAnchor = null;
    }

    function positionFormulaPop(anchor) {
        const pop = $('eveFormulaPop');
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

    function openFormulaPop(key, row, anchor) {
        const info = (typeof T.explainFor === 'function')
            ? T.explainFor(key, row, records, cfg.startPo)
            : null;
        showFormulaPop(info, key, anchor);
    }

    function showFormulaPop(info, key, anchor) {
        const pop = $('eveFormulaPop');
        if (!pop || !info) return;

        document.querySelectorAll('.eve-table .pcw-formula-cell.is-active').forEach((el) => {
            el.classList.remove('is-active');
        });
        if (anchor) anchor.classList.add('is-active');
        formulaAnchor = anchor;

        if ($('eveFormulaTitle')) $('eveFormulaTitle').textContent = info.title || key || '—';
        if ($('eveFormulaDesc')) $('eveFormulaDesc').textContent = info.desc || '';

        const exprBox = $('eveFormulaExpr');
        const exprText = $('eveFormulaExprText');
        if ($('eveFormulaExprLabel')) $('eveFormulaExprLabel').textContent = info.formulaLabel || 'SAP API COLUMN';
        if (exprBox && exprText) {
            if (info.formula) {
                exprBox.hidden = false;
                exprText.textContent = info.formula;
            } else {
                exprBox.hidden = true;
                exprText.textContent = '';
            }
        }

        const stepsBox = $('eveFormulaSteps');
        const stepsList = $('eveFormulaStepsList');
        const result = $('eveFormulaResult');
        if (stepsBox && stepsList && result) {
            const steps = Array.isArray(info.steps) ? info.steps : [];
            if (steps.length) {
                stepsBox.hidden = false;
                stepsList.innerHTML = steps.map((s) => (
                    `<li><span class="pcw-formula-dot"></span>`
                    + `<span class="pcw-formula-step-label">${esc(s.label)}</span>`
                    + `<strong>${esc(s.value)}</strong></li>`
                )).join('');
                result.innerHTML = `<span class="pcw-formula-dot is-solid"></span>`
                    + `<span class="pcw-formula-step-label">${esc(info.resultLabel || info.title || key)}</span>`
                    + `<div class="pcw-formula-result-expr">${esc(info.resultExpr || '')}</div>`;
            } else {
                stepsBox.hidden = true;
                stepsList.innerHTML = '';
                result.innerHTML = '';
            }
        }

        const exBox = $('eveFormulaExample');
        const exText = $('eveFormulaExampleText');
        if (exBox && exText) {
            if (info.example) {
                exBox.hidden = false;
                exText.textContent = info.example;
            } else {
                exBox.hidden = true;
                exText.textContent = '';
            }
        }

        // Move pop to body so fixed positioning is not clipped by table overflow
        if (pop.parentElement !== document.body) {
            document.body.appendChild(pop);
        }
        positionFormulaPop(anchor);
    }

    // E-sign Approve tab calls opener.pscOnPoApproved(po)
    window.pscOnPoApproved = onPoApprovedFromPass;

    bind();
    void loadPo();
})();

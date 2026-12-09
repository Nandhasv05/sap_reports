<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Constrained PO PDF viewer — fits pages smaller than Chrome's default 100% zoom
 */
$po = preg_replace('/\D/', '', (string) ($po ?? ($_GET['po'] ?? ''))) ?? '';
$poLabel = $po !== '' ? ltrim($po, '0') : '';
if ($poLabel === '') {
    $poLabel = $po;
}
$rawPdfUrl = (string) ($rawPdfUrl ?? (url('purchase-order/pdf') . '?po=' . rawurlencode($po) . '&raw=1'));
$pageTitle = 'PO ' . ($poLabel !== '' ? $poLabel : 'PDF');
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e($pageTitle) ?></title>
    <style>
        :root {
            --bg: #0f172a;
            --panel: #1e293b;
            --text: #e2e8f0;
            --muted: #94a3b8;
            --accent: #7c3aed;
            --page-max: 820px; /* keeps PO page visually smaller than full browser width */
        }
        * { box-sizing: border-box; }
        html, body {
            margin: 0;
            height: 100%;
            background: var(--bg);
            color: var(--text);
            font-family: "Segoe UI", system-ui, sans-serif;
        }
        .pov-top {
            position: sticky;
            top: 0;
            z-index: 5;
            display: flex;
            align-items: center;
            gap: 12px;
            flex-wrap: wrap;
            padding: 10px 14px;
            background: rgba(15, 23, 42, .94);
            border-bottom: 1px solid rgba(148, 163, 184, .25);
            backdrop-filter: blur(8px);
        }
        .pov-top strong { font-size: 14px; letter-spacing: .02em; }
        .pov-top span { color: var(--muted); font-size: 12px; font-weight: 600; }
        .pov-actions { margin-left: auto; display: flex; gap: 8px; align-items: center; }
        .pov-btn {
            appearance: none;
            border: 1px solid rgba(167, 139, 250, .45);
            background: rgba(124, 58, 237, .18);
            color: #ede9fe;
            border-radius: 999px;
            padding: 6px 12px;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
        }
        .pov-btn:hover { background: rgba(124, 58, 237, .32); }
        .pov-btn.is-ghost {
            background: transparent;
            border-color: rgba(148, 163, 184, .35);
            color: var(--muted);
        }
        .pov-stage {
            min-height: calc(100% - 48px);
            padding: 16px 12px 28px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 14px;
        }
        .pov-page {
            width: min(100%, var(--page-max));
            background: #fff;
            box-shadow: 0 12px 40px rgba(0, 0, 0, .45);
            border-radius: 2px;
            overflow: hidden;
            position: relative;
        }
        .pov-page canvas {
            display: block;
            width: 100% !important;
            height: auto !important;
            background: #fff;
        }
        .pov-page-label {
            position: absolute;
            top: 8px;
            right: 8px;
            z-index: 1;
            padding: 2px 8px;
            border-radius: 999px;
            background: rgba(15, 23, 42, .72);
            color: #fff;
            font-size: 11px;
            font-weight: 700;
            pointer-events: none;
        }
        .pov-status {
            margin: 48px auto;
            text-align: center;
            color: var(--muted);
            font-weight: 700;
        }
        .pov-status.is-err { color: #fca5a5; }
    </style>
</head>
<body>
    <header class="pov-top">
        <strong>Purchase Order PDF</strong>
        <span id="povPoMeta"><?= $poLabel !== '' ? ('PO ' . e($poLabel)) : 'Loading…' ?></span>
        <span id="povPageMeta"></span>
        <div class="pov-actions">
            <button type="button" class="pov-btn is-ghost" id="povZoomOut" title="Zoom out">−</button>
            <button type="button" class="pov-btn is-ghost" id="povZoomIn" title="Zoom in">+</button>
            <button type="button" class="pov-btn is-ghost" id="povFit" title="Fit width">Fit</button>
            <a class="pov-btn" id="povOpenRaw" href="<?= e($rawPdfUrl) ?>" target="_blank" rel="noopener">Open raw</a>
        </div>
    </header>
    <main class="pov-stage" id="povStage">
        <div class="pov-status" id="povStatus">Loading PDF…</div>
    </main>

    <script src="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js"></script>
    <script>
    (function () {
        var rawUrl = <?= json_encode($rawPdfUrl, JSON_UNESCAPED_SLASHES) ?>;
        var stage = document.getElementById('povStage');
        var statusEl = document.getElementById('povStatus');
        var pageMeta = document.getElementById('povPageMeta');
        var pdfDoc = null;
        var userScale = 0; // 0 = auto-fit

        if (window.pdfjsLib) {
            pdfjsLib.GlobalWorkerOptions.workerSrc =
                'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
        }

        function pageMaxPx() {
            var cssMax = 820;
            try {
                var raw = getComputedStyle(document.documentElement).getPropertyValue('--page-max') || '820px';
                cssMax = parseFloat(raw) || 820;
            } catch (_) {}
            return Math.max(280, Math.min(cssMax, (stage.clientWidth || window.innerWidth || 900) - 24));
        }

        function setStatus(msg, isErr) {
            if (!statusEl) return;
            statusEl.hidden = !msg;
            statusEl.textContent = msg || '';
            statusEl.classList.toggle('is-err', !!isErr);
            if (msg && statusEl.parentElement !== stage) stage.appendChild(statusEl);
        }

        async function renderAll() {
            if (!pdfDoc || !stage) return;
            var total = pdfDoc.numPages || 1;
            var first = await pdfDoc.getPage(1);
            var base = first.getViewport({ scale: 1 });
            var fitScale = pageMaxPx() / Math.max(1, base.width);
            // Slightly under fit so pages look smaller than full Chrome 100% / FitH
            var scale = userScale > 0 ? userScale : Math.max(0.35, Math.min(fitScale * 0.92, 1.05));
            var ratio = Math.min(2, window.devicePixelRatio || 1);

            stage.querySelectorAll('.pov-page').forEach(function (n) { n.remove(); });
            setStatus('');

            for (var n = 1; n <= total; n += 1) {
                var page = await pdfDoc.getPage(n);
                var viewport = page.getViewport({ scale: scale });
                var wrap = document.createElement('div');
                wrap.className = 'pov-page';
                var label = document.createElement('span');
                label.className = 'pov-page-label';
                label.textContent = 'Page ' + n + ' / ' + total;
                wrap.appendChild(label);
                var canvas = document.createElement('canvas');
                canvas.width = Math.floor(viewport.width * ratio);
                canvas.height = Math.floor(viewport.height * ratio);
                canvas.style.width = Math.floor(viewport.width) + 'px';
                canvas.style.height = Math.floor(viewport.height) + 'px';
                wrap.appendChild(canvas);
                stage.appendChild(wrap);
                var ctx = canvas.getContext('2d');
                ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, viewport.width, viewport.height);
                await page.render({ canvasContext: ctx, viewport: viewport }).promise;
            }
            if (pageMeta) {
                pageMeta.textContent = total + ' page' + (total === 1 ? '' : 's')
                    + ' · ' + Math.round(scale * 100) + '%';
            }
        }

        async function boot() {
            if (!window.pdfjsLib) {
                setStatus('PDF viewer failed to load.', true);
                return;
            }
            try {
                pdfDoc = await pdfjsLib.getDocument({ url: rawUrl, withCredentials: true }).promise;
                await renderAll();
            } catch (err) {
                setStatus((err && err.message) ? err.message : 'Could not open PO PDF.', true);
            }
        }

        document.getElementById('povZoomIn')?.addEventListener('click', function () {
            var cur = userScale > 0 ? userScale : 0.9;
            userScale = Math.min(2, Math.round((cur + 0.1) * 100) / 100);
            void renderAll();
        });
        document.getElementById('povZoomOut')?.addEventListener('click', function () {
            var cur = userScale > 0 ? userScale : 0.9;
            userScale = Math.max(0.35, Math.round((cur - 0.1) * 100) / 100);
            void renderAll();
        });
        document.getElementById('povFit')?.addEventListener('click', function () {
            userScale = 0;
            void renderAll();
        });

        var resizeT = 0;
        window.addEventListener('resize', function () {
            if (userScale > 0) return;
            window.clearTimeout(resizeT);
            resizeT = window.setTimeout(function () { void renderAll(); }, 160);
        });

        void boot();
    })();
    </script>
</body>
</html>

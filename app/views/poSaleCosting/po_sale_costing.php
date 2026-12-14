<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 24/11/2026
 * DESCRIPTION : PO Sale Costing — search PO number → validation detail + aside
 */
$home = (string) ($home ?? sap_reports_evol_url('portal_dashboard.php'));
$catalogHome = (string) ($catalogHome ?? url('/'));
$logoUrl = (string) ($logoUrl ?? sap_reports_logo_url());
$validateUrl = (string) ($validateUrl ?? url('purchase-order/validate'));
$validateBulkUrl = (string) ($validateBulkUrl ?? url('posalecosting/validate-bulk'));
$passUrl = (string) ($passUrl ?? url('purchase-order/pass'));
$manualMapUrl = (string) ($manualMapUrl ?? url('purchase-order/manual-map'));
$chargesUrl = (string) ($chargesUrl ?? url('purchase-order/charges'));
$portalRevertUrl = (string) ($portalRevertUrl ?? url('purchase-order/portal-revert'));
$pdfUrl = (string) ($pdfUrl ?? url('purchase-order/pdf'));
$canPassPo = !empty($canPassPo);
$canValidate = !empty($canValidate);
$canSapRevert = !empty($canSapRevert);
$canPortalRevert = !empty($canPortalRevert);
$canEsign = !empty($canEsign);
$startPo = preg_replace('/\D/', '', (string) ($_GET['po'] ?? '')) ?? '';
$startMatRaw = strtolower((string) ($_GET['mat_cat'] ?? 'all'));
$startMat = in_array($startMatRaw, ['fabric', 'trims'], true) ? $startMatRaw : 'all';
$poCostingUrl = (string) ($poCostingUrl ?? url('po-costing'));
$costingHomeUrl = $poCostingUrl;
$poSaleCostingUrl = (string) ($poSaleCostingUrl ?? url('posalecosting'));
$existingViewUrl = (string) ($existingViewUrl ?? url('existing-view'));
$purchaseOrderUrl = (string) ($purchaseOrderUrl ?? url('purchase-order'));
$listDataUrl = (string) ($listDataUrl ?? url('posalecosting/data'));
$zcostUrl = (string) ($zcostUrl ?? url('zcost'));
$activePanel = 'sale';
?>
<div class="rpt-app is-po-sale-costing is-psc-lookup" id="pscPage"
     data-validate-url="<?= e($validateUrl) ?>"
     data-validate-bulk-url="<?= e($validateBulkUrl) ?>"
     data-pass-url="<?= e($passUrl) ?>"
     data-manual-map-url="<?= e($manualMapUrl) ?>"
     data-charges-url="<?= e($chargesUrl) ?>"
     data-portal-revert-url="<?= e($portalRevertUrl) ?>"
     data-pdf-url="<?= e($pdfUrl) ?>"
     data-list-url="<?= e($listDataUrl) ?>"
     data-zcost-url="<?= e($zcostUrl) ?>"
     data-can-pass-po="<?= $canPassPo ? '1' : '0' ?>"
     data-can-validate="<?= $canValidate ? '1' : '0' ?>"
     data-can-sap-revert="<?= $canSapRevert ? '1' : '0' ?>"
     data-can-portal-revert="<?= $canPortalRevert ? '1' : '0' ?>"
     data-can-esign="<?= $canEsign ? '1' : '0' ?>"
     data-start-po="<?= e($startPo) ?>"
     data-start-mat="<?= e($startMat) ?>"
     data-po-costing-url="<?= e($poCostingUrl) ?>"
     data-purchase-order-url="<?= e($purchaseOrderUrl) ?>">

    <?php
        // Lookup screen needs no boot loader; only show when deep-linking ?po=
        $loaderVisible = ($startPo !== '');
        $loaderAutoHide = false;
        $loaderMessage = $startPo !== ''
            ? ('Validating PO ' . $startPo . '…')
            : 'Preparing Released PO…';
        $loaderSteps = $startPo !== ''
            ? [
                'Validating PO ' . $startPo . '…',
                'Loading PO items from SAP…',
                'Matching costing lines…',
                'Building detail view…',
            ]
            : [
                'Preparing Released PO…',
                'Connecting to SAP…',
                'Ready for search…',
            ];
    ?>

    <header class="rpt-bar is-pcw-top psc-rpt-bar">
        <div class="rpt-bar-left">
            <a href="<?= e($home) ?>" class="rpt-brand" aria-label="EVOLV" title="EVOLV Portal Dashboard">
                <img src="<?= e($logoUrl) ?>" alt="evolv">
            </a>
            <a href="<?= e($catalogHome) ?>" class="rpt-home" aria-label="All Reports" title="Reports Catalog">
                <span class="material-icons-round">apps</span>
            </a>
            <a href="<?= e($home) ?>" class="rpt-home" aria-label="Portal home" title="Portal Dashboard">
                <span class="material-icons-round">home</span>
            </a>
            <div class="rpt-name" id="pscPageTitle"><strong>Released PO</strong></div>
            <?php
                $hdrBrands = is_array($brands ?? null) ? $brands : [];
                $hdrMat = in_array($startMat, ['fabric', 'trims'], true) ? $startMat : 'all';
            ?>
            <form class="rpt-search prod-filters po-filters pcb-header-filters psc-list-header-filters"
                  id="pscListHeaderFilters" autocomplete="off" novalidate
                  aria-label="PO list filters" hidden>
                <div class="pcb-mat-seg" role="radiogroup" aria-label="Material type">
                    <label class="pcb-mat-opt">
                        <input type="radio" name="psc_hdr_mat" value="all"<?= $hdrMat === 'all' ? ' checked' : '' ?>>
                        <span>All</span>
                    </label>
                    <label class="pcb-mat-opt">
                        <input type="radio" name="psc_hdr_mat" value="fabric"<?= $hdrMat === 'fabric' ? ' checked' : '' ?>>
                        <span>Fabric</span>
                    </label>
                    <label class="pcb-mat-opt">
                        <input type="radio" name="psc_hdr_mat" value="trims"<?= $hdrMat === 'trims' ? ' checked' : '' ?>>
                        <span>Trims</span>
                    </label>
                </div>
                <div class="po-multi-dropdown pcb-header-brand psc-hdr-brand" id="pscHdrBrandDropdown" title="Filter by brand name">
                    <input type="hidden" name="brand" id="pscHdrBrand" value="">
                    <button type="button" class="po-multi-trigger" id="pscHdrBrandTrigger"
                            aria-haspopup="true" aria-expanded="false" aria-label="Brand name">
                        <span class="material-icons-round po-multi-icon">sell</span>
                        <span class="po-multi-label" id="pscHdrBrandLabel">All Brands</span>
                        <span class="po-multi-badge" id="pscHdrBrandBadge" style="display:none;">0</span>
                        <span class="material-icons-round po-multi-arrow">expand_more</span>
                    </button>
                    <div class="po-multi-menu" id="pscHdrBrandMenu" role="menu">
                        <div class="po-multi-search-wrap">
                            <span class="material-icons-round">search</span>
                            <input type="text" id="pscHdrBrandSearch" class="po-multi-search" placeholder="Search brands…" autocomplete="off">
                            <button type="button" id="pscHdrBrandSearchClear" class="po-multi-search-clear" style="display:none;" title="Clear search">
                                <span class="material-icons-round">close</span>
                            </button>
                        </div>
                        <div class="po-multi-actions">
                            <button type="button" class="po-multi-action-btn" id="pscHdrBrandSelectAll">Select All</button>
                            <span class="po-multi-action-dot">|</span>
                            <button type="button" class="po-multi-action-btn" id="pscHdrBrandClearAll">Clear All</button>
                            <span class="po-multi-selected-info" id="pscHdrBrandCountInfo">
                                0 of <?= count($hdrBrands) ?> selected
                            </span>
                        </div>
                        <div class="po-multi-list" id="pscHdrBrandList">
                            <?php foreach ($hdrBrands as $b): ?>
                                <?php
                                $bCode = (string) ($b['code'] ?? '');
                                $bName = (string) ($b['name'] ?? $bCode);
                                if ($bCode === '') {
                                    continue;
                                }
                                ?>
                                <label class="po-multi-item" data-code="<?= e($bCode) ?>" data-name="<?= e(strtolower($bName)) ?>">
                                    <input type="checkbox" class="po-multi-checkbox" value="<?= e($bCode) ?>">
                                    <span class="po-multi-item-name"><?= e($bName) ?></span>
                                    <span class="po-multi-item-code"><?= e($bCode) ?></span>
                                </label>
                            <?php endforeach; ?>
                        </div>
                        <div class="po-multi-footer">
                            <button type="button" class="po-multi-btn-cancel" id="pscHdrBrandCancel">Cancel</button>
                            <button type="button" class="po-multi-btn-apply" id="pscHdrBrandApply">
                                <span class="material-icons-round">check</span>
                                <span>Apply</span>
                            </button>
                        </div>
                    </div>
                </div>
                <label class="rpt-field po-direct-search pcb-header-search" title="Search PO number">
                    <span class="material-icons-round">search</span>
                    <input type="search" id="pscHdrListPo" name="po_search" value=""
                           placeholder="Search PO #"
                           inputmode="numeric" maxlength="10" autocomplete="off"
                           aria-label="Search purchase order number">
                </label>
                <button type="submit" class="psc-hdr-search-btn" id="pscHdrListSearchBtn" title="Apply filters / open PO">
                    <span class="material-icons-round">search</span>
                    <span>Search</span>
                </button>
                <button type="button" class="psc-hdr-back-btn" id="pscHdrBackBtn"
                        title="Back to filters" aria-label="Back to lookup filters">
                    <span class="material-icons-round" aria-hidden="true">arrow_back</span>
                    <span>Back</span>
                </button>
            </form>
            <form class="pcw-control-bar" id="pscHeaderForm" autocomplete="off" novalidate hidden>
                <label class="pcw-cb-po">
                    <span>PURCH ORD NO</span>
                    <input type="text" id="pscHdrPo" name="po" value="<?= e($startPo) ?>"
                           inputmode="numeric" maxlength="10" autocomplete="off"
                           aria-label="Purchase order number">
                </label>
                <button type="submit" class="pcw-cb-btn" id="pscHdrSearchBtn" title="Search">
                    <i class="fas fa-search"></i> SEARCH
                </button>
                <?php if ($canPassPo): ?>
                <button type="button" class="pcw-cb-btn is-pass" id="pscPassBtn" hidden disabled
                        title="Pass PO">PASS PO</button>
                <?php endif; ?>
                <?php if ($canSapRevert): ?>
                <button type="button" class="pcw-cb-btn is-revert" id="pscSapRevertBtn" hidden disabled
                        title="SAP Revert - POApprovalSet Value = &quot;&quot;">SAP REVERT</button>
                <?php endif; ?>
                <?php if ($canPortalRevert): ?>
                <button type="button" class="pcw-cb-btn is-portal-revert" id="pscPortalRevertBtn" hidden disabled
                        title="Portal Revert - clear release log + delete PO PDF">PORTAL REVERT</button>
                <?php endif; ?>
                <div class="pcw-cb-status" id="pscPassStatus">STATUS : —</div>
            </form>
        </div>
        <?php require base_path('app/views/partials/header_nav_right.php'); ?>
    </header>

    <div class="psc-body poc-body is-full-width">
        <?php require base_path('app/views/PoCostingValidation/partials/poc_sidenav.php'); ?>

        <main class="psc-main" id="pscMain">
            <?php require base_path('app/views/poSaleCosting/partials/po_search_lookup.php'); ?>
            <?php require base_path('app/views/poSaleCosting/partials/po_list_report.php'); ?>
            <?php require base_path('app/views/poSaleCosting/partials/po_validation_detail.php'); ?>
        </main>
    </div>

    <div class="pcw-match-offcanvas" id="pscMatchPop" hidden aria-hidden="true">
        <div class="pcw-match-backdrop" id="pscMatchBackdrop"></div>
        <aside class="pcw-match-panel" id="pscMatchPanel" role="dialog" aria-modal="true" aria-labelledby="pscMatchTitle">
            <div class="pcw-match-head">
                <div class="pcw-match-head-left">
                    <span class="pcw-match-icon material-icons-round">link</span>
                    <div>
                        <span class="pcw-match-kicker">PO Costing Validation</span>
                        <strong id="pscMatchTitle">Manual Costing Mapping</strong>
                        <p id="pscMatchDesc">Select a matching costing row from the quotation.</p>
                    </div>
                </div>
                <button type="button" class="pcw-match-close" id="pscMatchClose" aria-label="Close">&times;</button>
            </div>
            <div class="pcw-match-layout">
                <div class="pcw-match-meta" id="pscMatchMeta"></div>
                <div class="pcw-match-body">
                    <section class="pcw-match-main">
                        <div class="pcw-match-table-wrap">
                            <div class="pcw-match-table-head">
                                <strong id="pscMatchTableTitle">Select Matching Costing Row from Quotation</strong>
                                <div class="pcw-match-search">
                                    <span class="material-icons-round">search</span>
                                    <input type="search" id="pscMatchSearch" placeholder="Search in costing description…" autocomplete="off">
                                </div>
                            </div>
                            <div class="pcw-match-list" id="pscMatchList" role="listbox" aria-label="zCOST candidates"></div>
                        </div>
                        <div class="pcw-match-foot">
                            <p class="pcw-match-remap-hint" id="pscMatchRemapHint" hidden>
                                Wrong mapping? Select another row, then click <strong>Update Mapping</strong>.
                            </p>
                            <div class="pcw-match-foot-actions">
                                <button type="button" class="rpt-tb-btn" id="pscMatchCancel">Cancel</button>
                                <button type="button" class="rpt-tb-btn rpt-tb-btn-primary" id="pscMatchApply" disabled>
                                    <span class="material-icons-round">check</span>
                                    <span id="pscMatchApplyLabel">Map &amp; Validate</span>
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </aside>
    </div>

    <div class="psc-exiting-modal" id="pscExitingModal" hidden aria-hidden="true">
        <div class="psc-exiting-modal-backdrop" id="pscExitingModalBackdrop"></div>
        <div class="psc-exiting-modal-card" role="dialog" aria-modal="true" aria-labelledby="pscExitingModalTitle">
            <header class="psc-exiting-modal-head">
                <div class="psc-exiting-modal-head-main">
                    <div>
                        <span class="psc-exiting-modal-kicker">PO Sale Costing</span>
                        <strong id="pscExitingModalTitle">Exiting view</strong>
                    </div>
                    <div class="psc-exiting-modal-metrics" id="pscExitingModalMetrics" aria-label="PO header metrics">
                        <article class="psc-ex-met is-mint">
                            <span class="psc-ex-met-label">PO Quantity</span>
                            <strong id="pscExMetPoQty">—</strong>
                        </article>
                        <article class="psc-ex-met is-lilac">
                            <span class="psc-ex-met-label">Total BOM Requirement</span>
                            <strong id="pscExMetBom">—</strong>
                        </article>
                        <article class="psc-ex-met is-coral">
                            <span class="psc-ex-met-label">Quantity Variance</span>
                            <strong id="pscExMetVar">—</strong>
                        </article>
                        <article class="psc-ex-met is-peach">
                            <span class="psc-ex-met-label">PO Rate</span>
                            <strong id="pscExMetPoRate">—</strong>
                        </article>
                        <article class="psc-ex-met is-cyan">
                            <span class="psc-ex-met-label">Avg. Costing Rate</span>
                            <strong id="pscExMetCostRate">—</strong>
                        </article>
                    </div>
                </div>
                <button type="button" class="psc-exiting-modal-close" id="pscExitingModalClose" aria-label="Close">&times;</button>
            </header>
            <div class="psc-exiting-modal-body">
                <div class="psc-exiting-toolbar" id="pscExitingModalToolbar" role="toolbar" aria-label="Exiting view columns">
                    <div class="rpt-cat-dropdown" id="pscExitingModalColDropdown">
                        <button type="button" class="rpt-tb-btn" id="pscExitingModalColBtn" title="Show or hide columns (saved in this browser)">
                            <span class="material-icons-round" aria-hidden="true">view_column</span>
                            <span>Columns</span>
                            <span class="material-icons-round rpt-cat-dd-arrow" style="font-size:14px;" aria-hidden="true">expand_more</span>
                        </button>
                        <div class="rpt-cat-dd-menu psc-exiting-col-menu" id="pscExitingModalColMenu" role="menu"></div>
                    </div>
                    <button type="button" class="rpt-tb-btn" id="pscExitingModalFilterBtn" title="Show column filter inputs">
                        <span class="material-icons-round" aria-hidden="true">filter_list</span>
                        <span>Column Filters</span>
                        <span class="rpt-tb-badge" id="pscExitingModalFilterBadge" hidden>0</span>
                    </button>
                    <span class="psc-exiting-col-save" id="pscExitingModalColSave" role="status" aria-live="polite" hidden></span>
                    <button type="button" class="rpt-tb-btn rpt-tb-btn-reset" id="pscExitingModalClearFiltersBtn" title="Clear column filters" hidden>
                        <span class="material-icons-round" aria-hidden="true">restart_alt</span>
                        <span>Clear Filters</span>
                    </button>
                </div>
                <div class="pwv-table-wrap psc-exiting-modal-table-wrap">
                    <table class="pwv-table is-detail psc-exiting-table is-wide" id="pscExitingModalTable">
                        <thead id="pscExitingModalHead"></thead>
                        <tbody id="pscExitingModalBody"></tbody>
                        <tfoot id="pscExitingModalFoot" hidden></tfoot>
                    </table>
                </div>
            </div>
        </div>
    </div>

    <div class="psc-exiting-modal psc-overall-modal" id="pscOverallSummaryModal" hidden aria-hidden="true">
        <div class="psc-exiting-modal-backdrop" id="pscOverallSummaryBackdrop"></div>
        <div class="psc-exiting-modal-card psc-overall-modal-card" role="dialog" aria-modal="true" aria-labelledby="pscOverallSummaryTitle">
            <header class="psc-overall-hero">
                <div class="psc-overall-hero-top">
                    <div class="psc-overall-hero-copy">
                        <span class="psc-overall-hero-kicker">PO Sale Costing</span>
                        <strong id="pscOverallSummaryTitle">Overall Summary</strong>
                        <p class="psc-overall-hero-sub" id="pscOverallHeroSub">PO rollup · coverage · value mix</p>
                    </div>
                    <div class="psc-overall-hero-actions">
                        <em class="pwv-result-badge" id="pscOverallSummaryBadge">—</em>
                        <button type="button" class="psc-exiting-modal-close" id="pscOverallSummaryClose" aria-label="Close">&times;</button>
                    </div>
                </div>
                <div class="psc-overall-cover" aria-label="BOM coverage meter">
                    <div class="psc-overall-cover-meta">
                        <span>BOM coverage</span>
                        <strong id="pscOsCoverPct">—</strong>
                    </div>
                    <div class="psc-overall-cover-track">
                        <span class="psc-overall-cover-fill" id="pscOsCoverFill" style="width:0%"></span>
                    </div>
                    <div class="psc-overall-cover-ends">
                        <span>PO <b id="pscOsCoverPo">—</b></span>
                        <span>BOM <b id="pscOsCoverBom">—</b></span>
                    </div>
                </div>
                <div class="psc-overall-kpi-rail" id="pscOverallSummaryMetrics" aria-label="Overall PO metrics">
                    <article class="psc-overall-kpi is-qty">
                        <span class="material-icons-round" aria-hidden="true">shopping_bag</span>
                        <div>
                            <span class="psc-overall-kpi-label">PO Qty</span>
                            <strong id="pscOsMetPoQty">—</strong>
                        </div>
                    </article>
                    <article class="psc-overall-kpi is-bom">
                        <span class="material-icons-round" aria-hidden="true">precision_manufacturing</span>
                        <div>
                            <span class="psc-overall-kpi-label">BOM Req</span>
                            <strong id="pscOsMetBom">—</strong>
                        </div>
                    </article>
                    <article class="psc-overall-kpi is-var">
                        <span class="material-icons-round" aria-hidden="true">swap_vert</span>
                        <div>
                            <span class="psc-overall-kpi-label">Qty Variance</span>
                            <strong id="pscOsMetVar">—</strong>
                        </div>
                    </article>
                    <article class="psc-overall-kpi is-rate">
                        <span class="material-icons-round" aria-hidden="true">sell</span>
                        <div>
                            <span class="psc-overall-kpi-label">PO Rate</span>
                            <strong id="pscOsMetPoRate">—</strong>
                        </div>
                    </article>
                    <article class="psc-overall-kpi is-cost">
                        <span class="material-icons-round" aria-hidden="true">trending_up</span>
                        <div>
                            <span class="psc-overall-kpi-label">Costing Rate</span>
                            <strong id="pscOsMetCostRate">—</strong>
                        </div>
                    </article>
                </div>
            </header>
            <div class="psc-exiting-modal-body psc-overall-modal-body">
                <div class="psc-overall-status-rail" id="pscOverallStatusRow" aria-label="Status counts"></div>
                <div class="psc-overall-compare-grid">
                    <article class="pwv-card psc-summary-card psc-overall-compare-card">
                        <h3>BOM Coverage</h3>
                        <p class="psc-overall-compare-hint">Analysis: how much of BOM requirement is covered by PO qty (covered vs shortage/surplus)</p>
                        <div class="psc-overall-chart-wrap is-donut">
                            <canvas id="pscOsChartBom" aria-label="BOM coverage doughnut chart"></canvas>
                        </div>
                        <ul class="psc-chart-legend" id="pscOsLegendBom"></ul>
                    </article>
                    <article class="pwv-card psc-summary-card psc-overall-compare-card">
                        <h3>zCOST Demand Gap</h3>
                        <p class="psc-overall-compare-hint">Analysis: PO order qty vs zCOST demand (GROSS × garment qty) — horizontal gap view</p>
                        <div class="psc-overall-chart-wrap">
                            <canvas id="pscOsChartZcost" aria-label="zCOST demand gap chart"></canvas>
                        </div>
                        <ul class="psc-chart-legend" id="pscOsLegendZcost"></ul>
                    </article>
                    <article class="pwv-card psc-summary-card psc-overall-compare-card">
                        <h3>Sales Value vs Qty</h3>
                        <p class="psc-overall-compare-hint">Analysis: per sale order — SO-wise qty (bars) vs SO-wise PO value (line)</p>
                        <div class="psc-overall-chart-wrap">
                            <canvas id="pscOsChartSales" aria-label="Sales qty vs value mixed chart"></canvas>
                        </div>
                        <ul class="psc-chart-legend" id="pscOsLegendSales"></ul>
                    </article>
                    <article class="pwv-card psc-summary-card psc-overall-compare-card">
                        <h3>Quotation Value Share</h3>
                        <p class="psc-overall-compare-hint">Analysis: share of SO-wise PO value contributed by each quotation</p>
                        <div class="psc-overall-chart-wrap is-donut">
                            <canvas id="pscOsChartQuote" aria-label="Quotation value share doughnut chart"></canvas>
                        </div>
                        <ul class="psc-chart-legend" id="pscOsLegendQuote"></ul>
                    </article>
                </div>
            </div>
        </div>
    </div>

    <div class="pcw-formula-pop" id="pscFormulaPop" hidden role="dialog" aria-modal="false" aria-labelledby="pscFormulaTitle">
        <button type="button" class="pcw-formula-close" id="pscFormulaClose" aria-label="Close">&times;</button>
        <div class="pcw-formula-head">
            <strong id="pscFormulaTitle">—</strong>
            <p id="pscFormulaDesc"></p>
        </div>
        <div class="pcw-formula-formula" id="pscFormulaExpr" hidden>
            <div class="pcw-formula-formula-label">
                <span class="pcw-formula-sigma" aria-hidden="true">Σ</span>
                <span id="pscFormulaExprLabel">SAP API COLUMN</span>
            </div>
            <code id="pscFormulaExprText"></code>
        </div>
        <div class="pcw-formula-steps" id="pscFormulaSteps" hidden>
            <div class="pcw-formula-steps-label">VALUE DETAIL</div>
            <ul id="pscFormulaStepsList"></ul>
            <div class="pcw-formula-result" id="pscFormulaResult"></div>
        </div>
        <div class="pcw-formula-example" id="pscFormulaExample" hidden>
            <span>SOURCE</span>
            <p id="pscFormulaExampleText"></p>
        </div>
    </div>

    <div class="psc-confirm-modal" id="pscConfirmModal" hidden aria-hidden="true">
        <div class="psc-confirm-backdrop" id="pscConfirmBackdrop"></div>
        <div class="psc-confirm-card" role="dialog" aria-modal="true" aria-labelledby="pscConfirmTitle">
            <header class="psc-confirm-head">
                <span class="psc-confirm-ico material-icons-round" id="pscConfirmIcon" aria-hidden="true">help</span>
                <div>
                    <span class="psc-confirm-kicker">PO Sale Costing</span>
                    <strong id="pscConfirmTitle">Confirm</strong>
                </div>
            </header>
            <div class="psc-confirm-body">
                <p id="pscConfirmMessage">Are you sure?</p>
            </div>
            <footer class="psc-confirm-foot">
                <button type="button" class="rpt-tb-btn" id="pscConfirmCancel">Cancel</button>
                <button type="button" class="rpt-tb-btn rpt-tb-btn-primary" id="pscConfirmOk">Continue</button>
            </footer>
        </div>
    </div>

    <div class="pwv-toast" id="pscToast" hidden role="status" aria-live="polite"></div>
</div>

<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
<script src="<?= e(asset('js/po-sale-costing.js')) ?>?v=<?= filemtime(sap_reports_public_file('js/po-sale-costing.js')) ?: time() ?>"></script>

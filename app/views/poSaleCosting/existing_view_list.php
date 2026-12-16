<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Classic View — Find POs lookup first, then list → Exiting view
 */
$home = (string) ($home ?? sap_reports_evol_url('portal_dashboard.php'));
$catalogHome = (string) ($catalogHome ?? url('/'));
$logoUrl = (string) ($logoUrl ?? sap_reports_logo_url());
$listDataUrl = (string) ($listDataUrl ?? url('posalecosting/data'));
$validateBulkUrl = (string) ($validateBulkUrl ?? url('posalecosting/validate-bulk'));
$pdfUrl = (string) ($pdfUrl ?? url('purchase-order/pdf'));
$poCostingUrl = (string) ($poCostingUrl ?? url('po-costing'));
$poSaleCostingUrl = (string) ($poSaleCostingUrl ?? url('posalecosting'));
$existingViewUrl = (string) ($existingViewUrl ?? url('existing-view'));
$exitingViewUrl = (string) ($exitingViewUrl ?? url('existing-view/exiting'));
$costingHomeUrl = $poCostingUrl;
$activePanel = 'classic';
$brands = is_array($brands ?? null) ? $brands : [];
$startList = isset($_GET['list']) && (string) $_GET['list'] === '1';
?>
<div class="rpt-app is-existing-view-list is-po-sale-costing<?= $startList ? ' is-evl-list' : ' is-evl-lookup' ?>" id="evlPage"
     data-list-url="<?= e($listDataUrl) ?>"
     data-validate-bulk-url="<?= e($validateBulkUrl) ?>"
     data-pdf-url="<?= e($pdfUrl) ?>"
     data-exiting-url="<?= e($exitingViewUrl) ?>"
     data-existing-url="<?= e($existingViewUrl) ?>"
     data-start-list="<?= $startList ? '1' : '0' ?>">

    <header class="rpt-bar is-pcw-top evl-bar">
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
            <div class="rpt-name"><strong>Classic View</strong></div>
            <?php $hdrBrands = $brands; ?>
            <form class="rpt-search prod-filters po-filters pcb-header-filters psc-list-header-filters evl-filters"
                  id="evlFilters" autocomplete="off" novalidate
                  aria-label="Classic View filters" hidden>
                <div class="pcb-mat-seg evl-mat-seg" role="radiogroup" aria-label="Material type">
                    <label class="pcb-mat-opt evl-mat-opt">
                        <input type="radio" name="evl_mat" value="all" checked>
                        <span>All</span>
                    </label>
                    <label class="pcb-mat-opt evl-mat-opt">
                        <input type="radio" name="evl_mat" value="fabric">
                        <span>Fabric</span>
                    </label>
                    <label class="pcb-mat-opt evl-mat-opt">
                        <input type="radio" name="evl_mat" value="trims">
                        <span>Trims</span>
                    </label>
                </div>
                <div class="po-multi-dropdown pcb-header-brand psc-hdr-brand evl-hdr-brand" id="evlHdrBrandDropdown" title="Filter by brand name (multi-select)">
                    <input type="hidden" name="brand" id="evlHdrBrand" value="">
                    <button type="button" class="po-multi-trigger" id="evlHdrBrandTrigger"
                            aria-haspopup="true" aria-expanded="false" aria-label="Brand name">
                        <span class="material-icons-round po-multi-icon">sell</span>
                        <span class="po-multi-label" id="evlHdrBrandLabel">All Brands</span>
                        <span class="po-multi-badge" id="evlHdrBrandBadge" style="display:none;">0</span>
                        <span class="material-icons-round po-multi-arrow">expand_more</span>
                    </button>
                    <div class="po-multi-menu" id="evlHdrBrandMenu" role="menu">
                        <div class="po-multi-search-wrap">
                            <span class="material-icons-round">search</span>
                            <input type="text" id="evlHdrBrandSearch" class="po-multi-search" placeholder="Search brands…" autocomplete="off">
                            <button type="button" id="evlHdrBrandSearchClear" class="po-multi-search-clear" style="display:none;" title="Clear search">
                                <span class="material-icons-round">close</span>
                            </button>
                        </div>
                        <div class="po-multi-actions">
                            <button type="button" class="po-multi-action-btn" id="evlHdrBrandSelectAll">Select All</button>
                            <span class="po-multi-action-dot">|</span>
                            <button type="button" class="po-multi-action-btn" id="evlHdrBrandClearAll">Clear All</button>
                            <span class="po-multi-selected-info" id="evlHdrBrandCountInfo">
                                0 of <?= count($hdrBrands) ?> selected
                            </span>
                        </div>
                        <div class="po-multi-list" id="evlHdrBrandList">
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
                            <button type="button" class="po-multi-btn-cancel" id="evlHdrBrandCancel">Cancel</button>
                            <button type="button" class="po-multi-btn-apply" id="evlHdrBrandApply">
                                <span class="material-icons-round">check</span>
                                <span>Apply</span>
                            </button>
                        </div>
                    </div>
                </div>
                <label class="rpt-field po-direct-search pcb-header-search evl-search-field" title="Search PO number">
                    <span class="material-icons-round">search</span>
                    <input type="search" id="evlPoSearch" name="po_search" placeholder="Search PO #"
                           inputmode="numeric" maxlength="10" autocomplete="off" aria-label="Search purchase order">
                </label>
                <button type="submit" class="psc-hdr-search-btn evl-search-btn" id="evlSearchBtn" title="Apply filters">
                    <span class="material-icons-round">search</span>
                    <span>Search</span>
                </button>
                <button type="button" class="psc-hdr-back-btn evl-back-btn" id="evlBackLookupBtn" title="Back to Find POs">
                    <span class="material-icons-round">arrow_back</span>
                    <span>Back</span>
                </button>
            </form>
        </div>
        <?php require base_path('app/views/partials/header_nav_right.php'); ?>
    </header>

    <div class="evl-body poc-body is-full-width">
        <?php require base_path('app/views/PoCostingValidation/partials/poc_sidenav.php'); ?>

        <main class="evl-main" id="evlMain">
            <!-- First screen: Find purchase orders -->
            <section class="evl-lookup" id="evlLookup" aria-label="Find purchase orders"<?= $startList ? ' hidden' : '' ?>>
                <div class="evl-lookup-orbs" aria-hidden="true"><span></span><span></span><span></span></div>
                <div class="evl-lookup-card">
                    <p class="evl-lookup-kicker">Classic View</p>
                    <h1>Find purchase orders</h1>
                    <p class="evl-lookup-lede">Choose material type and brand, or enter a PO number from SAP.</p>
                    <form id="evlLookupForm" class="evl-lookup-form" autocomplete="off" novalidate>
                        <div class="evl-lk-mat" role="radiogroup" aria-label="Material type">
                            <button type="button" class="evl-lk-mat-btn on" data-mat="all" aria-pressed="true">All</button>
                            <button type="button" class="evl-lk-mat-btn" data-mat="fabric" aria-pressed="false">Fabric</button>
                            <button type="button" class="evl-lk-mat-btn" data-mat="trims" aria-pressed="false">Trims</button>
                        </div>
                        <input type="hidden" id="evlLkMat" name="mat_cat" value="all">

                        <div class="evl-lk-fields">
                            <div class="evl-lk-field-block">
                                <span class="evl-lk-label">Brand</span>
                                <div class="evl-lk-brand" id="evlLkBrandWrap">
                                    <input type="hidden" id="evlLkBrand" name="brand" value="">
                                    <button type="button" class="evl-lk-field" id="evlLkBrandBtn"
                                            aria-haspopup="listbox" aria-expanded="false">
                                        <span class="material-icons-round" aria-hidden="true">sell</span>
                                        <span id="evlLkBrandLabel">All Brands</span>
                                        <span class="material-icons-round" aria-hidden="true">expand_more</span>
                                    </button>
                                    <div class="evl-lk-dd" id="evlLkBrandMenu" role="listbox" hidden>
                                        <button type="button" class="evl-lk-dd-opt is-on" data-code="" role="option">All Brands</button>
                                        <?php foreach ($brands as $b): ?>
                                            <?php
                                            $bCode = (string) ($b['code'] ?? '');
                                            $bName = (string) ($b['name'] ?? $bCode);
                                            if ($bCode === '') continue;
                                            ?>
                                            <button type="button" class="evl-lk-dd-opt" data-code="<?= e($bCode) ?>" role="option">
                                                <?= e($bName) ?>
                                            </button>
                                        <?php endforeach; ?>
                                    </div>
                                </div>
                            </div>
                            <div class="evl-lk-field-block">
                                <span class="evl-lk-label">Purchase order <em>optional</em></span>
                                <label class="evl-lk-field">
                                    <span class="material-icons-round" aria-hidden="true">receipt_long</span>
                                    <input type="search" id="evlLkPo" name="po" placeholder="e.g. 4000008635"
                                           inputmode="numeric" maxlength="10" autocomplete="off"
                                           aria-label="Purchase order number">
                                </label>
                            </div>
                        </div>
                        <p class="evl-lookup-error" id="evlLookupError" role="alert" hidden></p>
                        <button type="submit" class="evl-lookup-submit" id="evlFindBtn">
                            <span class="material-icons-round" aria-hidden="true">search</span>
                            Find POs
                        </button>
                    </form>
                </div>
            </section>

            <!-- List (after Find POs) — Released PO modal table UI -->
            <div class="evl-list-panel" id="evlListPanel"<?= $startList ? '' : ' hidden' ?>>
                <section class="pcb psc-list" id="evlList" aria-label="Classic View purchase orders">
                    <div class="pcb-kpis" id="evlKpis">
                        <article class="pcb-kpi is-total is-filter is-active-filter" data-status-filter="" title="Show all POs" role="button" tabindex="0">
                            <span class="pcb-kpi-icon material-icons-round">description</span>
                            <div class="pcb-kpi-body">
                                <b id="evlKpiTotal">—</b>
                                <small>Total POs</small>
                            </div>
                        </article>
                        <article class="pcb-kpi is-pass is-filter" data-status-filter="PASSED" title="Filter: Valid" role="button" tabindex="0">
                            <span class="pcb-kpi-icon material-icons-round">check_circle</span>
                            <div class="pcb-kpi-body">
                                <b id="evlKpiValid">—</b>
                                <small id="evlKpiValidPct">Valid</small>
                            </div>
                        </article>
                        <article class="pcb-kpi is-review is-filter" data-status-filter="NEED_TO_REVIEW" title="Filter: Need to Review" role="button" tabindex="0">
                            <span class="pcb-kpi-icon material-icons-round">rate_review</span>
                            <div class="pcb-kpi-body">
                                <b id="evlKpiReview">—</b>
                                <small id="evlKpiReviewPct">Need to Review</small>
                            </div>
                        </article>
                        <article class="pcb-kpi is-pending is-filter" data-status-filter="MAPPING_REQUIRED" title="Filter: Mapping Required" role="button" tabindex="0">
                            <span class="pcb-kpi-icon material-icons-round">schedule</span>
                            <div class="pcb-kpi-body">
                                <b id="evlKpiMap">—</b>
                                <small id="evlKpiMapPct">Mapping Required</small>
                            </div>
                        </article>
                        <article class="pcb-kpi is-value">
                            <span class="pcb-kpi-icon material-icons-round">payments</span>
                            <div class="pcb-kpi-body">
                                <b id="evlKpiValue">—</b>
                                <small>Total PO Value</small>
                            </div>
                        </article>
                    </div>

                    <div class="pcb-table-card">
                        <div class="rpt-table-toolbar pcb-table-toolbar">
                            <div class="rpt-tb-search">
                                <span class="material-icons-round rpt-search-ico">search</span>
                                <input type="search" id="evlQuickSearch" class="rpt-tb-input" placeholder="Quick search PO #, Vendor, Brand…" autocomplete="off" spellcheck="false">
                            </div>
                            <div class="psc-status-seg" id="evlStatusFilter" role="group" aria-label="Filter by status">
                                <button type="button" class="psc-status-seg-btn is-on" data-status-filter="" title="All statuses">
                                    <span class="material-icons-round" aria-hidden="true">apps</span>
                                    <em>All</em>
                                </button>
                                <button type="button" class="psc-status-seg-btn is-pass" data-status-filter="PASSED" title="Valid">
                                    <span class="material-icons-round" aria-hidden="true">check_circle</span>
                                    <em>Valid</em>
                                </button>
                                <button type="button" class="psc-status-seg-btn is-review" data-status-filter="NEED_TO_REVIEW" title="Need to Review">
                                    <span class="material-icons-round" aria-hidden="true">rate_review</span>
                                    <em>Review</em>
                                </button>
                                <button type="button" class="psc-status-seg-btn is-mapping" data-status-filter="MAPPING_REQUIRED" title="Mapping Required">
                                    <span class="material-icons-round" aria-hidden="true">error</span>
                                    <em>Mapping</em>
                                </button>
                            </div>
                            <div class="rpt-tb-actions">
                                <span class="rpt-tb-count" id="evlCount">—</span>
                                <span class="psc-list-runtime" id="evlRuntime" hidden>
                                    <span class="psc-list-runtime-spin" aria-hidden="true"></span>
                                    <span id="evlRuntimeText">Validating…</span>
                                </span>
                                <button type="button" class="rpt-tb-btn rpt-tb-btn-excel" id="evlExcelBtn" title="Download Excel / CSV">
                                    <i class="fas fa-file-excel"></i>
                                    <span>Excel</span>
                                </button>
                            </div>
                        </div>

                        <div class="pcb-table-wrap is-scroll-body" id="evlTableWrap">
                            <div class="pcb-table-scrollx">
                                <table class="pcb-table psc-list-table" id="evlTable">
                                    <thead>
                                        <tr class="pcb-header-row">
                                            <th class="num">S.No</th>
                                            <th>Status</th>
                                            <th>PO Number</th>
                                            <th>PO Date</th>
                                            <th>Material</th>
                                            <th>Brand Name</th>
                                            <th class="num">Items</th>
                                            <th>Vendor Name</th>
                                            <th>Vendor Code</th>
                                            <th class="num">Passed</th>
                                            <th class="num">Unmatched</th>
                                            <th class="num">Pending</th>
                                            <th class="num">Total PO INR Value</th>
                                            <th>View PDF</th>
                                        </tr>
                                    </thead>
                                    <tbody id="evlBody">
                                        <tr class="pcb-empty"><td colspan="14">Click Find POs to load purchase orders.</td></tr>
                                    </tbody>
                                    <tfoot id="evlFoot" hidden>
                                        <tr>
                                            <th colspan="6" scope="row">Total</th>
                                            <th class="num" id="evlFootItems">—</th>
                                            <th colspan="2"></th>
                                            <th class="num" id="evlFootPassed">—</th>
                                            <th class="num" id="evlFootUnmatched">—</th>
                                            <th class="num" id="evlFootPending">—</th>
                                            <th class="num" id="evlFootValue">—</th>
                                            <th></th>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>

                        <div class="pcb-pager" id="evlPager" hidden>
                            <span class="rpt-page-info" id="evlPageInfo">Page 1 of 1</span>
                            <div class="rpt-page-controls" role="navigation" aria-label="Table pagination">
                                <button type="button" class="rpt-page-btn" id="evlPrev" title="Previous page" aria-label="Previous page">
                                    <i class="fas fa-angle-left"></i>
                                </button>
                                <button type="button" class="rpt-page-btn" id="evlNext" title="Next page" aria-label="Next page">
                                    <i class="fas fa-angle-right"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    </div>
</div>
<div class="evl-status-tip" id="evlStatusTip" hidden role="tooltip"></div>
<div class="evl-status-modal" id="evlStatusModal" hidden role="dialog" aria-modal="true" aria-labelledby="evlStatusTitle">
    <div class="evl-status-backdrop" data-status-close></div>
    <div class="evl-status-card">
        <button type="button" class="evl-status-x" data-status-close aria-label="Close">&times;</button>
        <div class="evl-status-head">
            <span class="psc-status-badge" id="evlStatusBadge">Status</span>
            <div>
                <h3 id="evlStatusTitle">Status reason</h3>
                <p id="evlStatusPo"></p>
            </div>
        </div>
        <p class="evl-status-reason" id="evlStatusReason"></p>
        <div class="evl-status-checks" id="evlStatusChecks"></div>
        <div class="evl-status-rows" id="evlStatusRows"></div>
        <div class="evl-status-foot">
            <button type="button" class="evl-status-close" data-status-close>Close</button>
        </div>
    </div>
</div>

<!-- Full-page loading overlay (list load + PO validation) -->
<div class="evl-busy" id="evlBusy" hidden role="status" aria-live="polite">
    <div class="evl-busy-card">
        <span class="eve-orbit evl-orbit" aria-hidden="true"><i></i><i></i><i></i></span>
        <strong id="evlBusyTitle">Loading purchase orders</strong>
        <span class="eve-loading-dots" aria-hidden="true"><b></b><b></b><b></b></span>
        <small id="evlBusySub"></small>
        <div class="evl-busy-track" hidden><span id="evlBusyBar"></span></div>
    </div>
</div>

<script src="<?= e(asset('js/existing-view-cache.js')) ?>"></script>
<script src="<?= e(asset('js/existing-view-list.js')) ?>"></script>

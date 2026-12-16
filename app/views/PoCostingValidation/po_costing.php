<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 04/11/2026 - Updated: 13/11/2026
 * DESCRIPTION : PO Costing Validation - Modern Unified UI
 *               Left icon sidenav | Unified Data Tables across Receive, Sent & Workflow Approved POs
*/  
// Keep boot/page loader over main content only - aside + header stay visible
$loaderContentScoped = true;
$home = (string) ($home ?? sap_reports_evol_url('portal_dashboard.php'));
$catalogHome = (string) ($catalogHome ?? url('/'));
$logoUrl = (string) ($logoUrl ?? sap_reports_logo_url());
$poBaseUrl = (string) ($poBaseUrl ?? url('purchase-order'));
$poEsignUrl = (string) ($poEsignUrl ?? sap_reports_evol_url('po_e_signature.php'));
$passLogUrl = (string) ($passLogUrl ?? url('purchase-order/pass-log'));
$passLogPageUrl = (string) ($passLogPageUrl ?? url('po-costing/pass-log'));
$sentBoxUrl = (string) ($sentBoxUrl ?? url('purchase-order/sent-box'));
$pdfUrl = (string) ($pdfUrl ?? url('purchase-order/pdf'));
$sendMailUrl = (string) ($sendMailUrl ?? url('purchase-order/send-mail'));
$usersUrl = (string) ($usersUrl ?? url('purchase-order/users'));
$workflowUrl = (string) ($workflowUrl ?? url('purchase-order/workflow'));
$workflowSaveUrl = (string) ($workflowSaveUrl ?? url('purchase-order/workflow/save'));
$workflowNotifyUrl = (string) ($workflowNotifyUrl ?? url('purchase-order/workflow/notify'));
$workflowDecideUrl = (string) ($workflowDecideUrl ?? url('purchase-order/workflow/decide'));
$workflowAckUrl = (string) ($workflowAckUrl ?? url('purchase-order/workflow/ack'));
if (!isset($canView)) {
    $canView = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'view')
        : true;
}
$canView = (bool) $canView;
if (!isset($canPassPo)) {
    $canPassPo = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'approve')
        : true;
}
$canPassPo = (bool) $canPassPo;
if (!isset($canAssign)) {
    $canAssign = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'assign')
        : true;
}
$canAssign = (bool) $canAssign;
if (!isset($canValidate)) {
    $canValidate = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'validate')
        : true;
}
$canValidate = (bool) $canValidate;
if (!isset($canEsign)) {
    $canEsign = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'esign')
        : true;
}
$canEsign = (bool) $canEsign;
if (!isset($canPortalRevert)) {
    $canPortalRevert = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'portal_revert')
        : false;
}
$canPortalRevert = (bool) $canPortalRevert;
$portalRevertUrl = (string) ($portalRevertUrl ?? url('purchase-order/portal-revert'));
if (!isset($canWorkbench)) {
    $canWorkbench = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'workbench')
        : true;
}
$canWorkbench = (bool) $canWorkbench;
if (!isset($canReceivePage)) {
    $canReceivePage = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'receive')
        : true;
}
$canReceivePage = (bool) $canReceivePage;
if (!isset($canSentPage)) {
    $canSentPage = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'sent')
        : true;
}
$canSentPage = (bool) $canSentPage;
if (!isset($canWorkflowPage)) {
    $canWorkflowPage = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'workflow')
        : true;
}
$canWorkflowPage = (bool) $canWorkflowPage;
if (!isset($canApprovedPage)) {
    $canApprovedPage = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'approved')
        : true;
}
$canApprovedPage = (bool) $canApprovedPage;
if (!isset($canRelatedPage)) {
    $canRelatedPage = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'related')
        : true;
}
$canRelatedPage = (bool) $canRelatedPage;
// Released Po page removed — keep flags false so sidenav / panel / bulk scripts stay off
$canFindPoPage = false;
$canAsideDashboard = false;
$canAsideReceive = $canReceivePage;
$canAsideSent = $canSentPage;
$canAsideWorkflow = $canWorkflowPage;
$canAsideApproved = $canApprovedPage;
$canAsideRelated = $canRelatedPage;
$relatedPoDataUrl = (string) ($relatedPoDataUrl ?? url('po-costing/related-po'));
$relatedPoStatusUrl = (string) ($relatedPoStatusUrl ?? url('po-costing/related-po/status'));
$relatedPoSentLogUrl = (string) ($relatedPoSentLogUrl ?? url('po-costing/related-po/sent-log'));
$searchPoDataUrl = (string) ($searchPoDataUrl ?? url('po-costing/search-po'));
$valuationReportUrl = (string) ($valuationReportUrl ?? url('po-costing/valuation-report'));
// Search PO page removed — keep flags false so sidenav / panel / scripts stay off
$canSearchPoPage = false;
$canAsideSearchPo = false;
if (!isset($canValuationReportPage)) {
    $canValuationReportPage = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'valuation_report')
        : true;
}
$canAsideValuation = (bool) $canValuationReportPage;
$costingHomeUrl = (string) ($costingHomeUrl ?? url('po-costing'));
$poSaleCostingUrl = (string) ($poSaleCostingUrl ?? url('posalecosting'));
if (!isset($canAsideClassicView)) {
    $canAsideClassicView = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'classic_view')
        : true;
}
$canAsideClassicView = (bool) $canAsideClassicView;
if (!isset($canAsidePoSaleCosting)) {
    $canAsidePoSaleCosting = function_exists('sap_reports_user_can')
        ? (
            sap_reports_user_can('po-costing', 'po_sale_costing')
            || sap_reports_user_can('posalecosting', 'view')
        )
        : true;
}
$canAsidePoSaleCosting = (bool) $canAsidePoSaleCosting;
$panelHref = static function (string $panel) use ($costingHomeUrl): string {
    $panel = trim($panel);
    if ($panel === '' || $panel === 'dashboard') {
        return $costingHomeUrl;
    }
    $sep = (strpos($costingHomeUrl, '?') !== false) ? '&' : '?';
    return $costingHomeUrl . $sep . 'panel=' . rawurlencode($panel);
};
$startPanelHintEarly = strtolower(trim((string) ($_GET['panel'] ?? '')));
if ($startPanelHintEarly === '' || $startPanelHintEarly === 'dashboard') {
    $startPanelHintEarly = '';
}
$releasedLookupFirst = false;
$poCostingAppClass = 'rpt-app is-po-costing is-workflow is-poc-v2';
?>
<div class="<?= e($poCostingAppClass) ?>" id="poCostingPage"
     data-po-base="<?= e($poBaseUrl) ?>"
     data-pass-log="<?= e($passLogUrl) ?>"
     data-pass-log-page="<?= e($passLogPageUrl) ?>"
     data-sent-box="<?= e($sentBoxUrl) ?>"
     data-pdf-url="<?= e($pdfUrl) ?>"
     data-send-mail="<?= e($sendMailUrl) ?>"
     data-users-url="<?= e($usersUrl) ?>"
     data-workflow-url="<?= e($workflowUrl) ?>"
     data-workflow-save="<?= e($workflowSaveUrl) ?>"
     data-workflow-notify="<?= e($workflowNotifyUrl) ?>"
     data-workflow-decide="<?= e($workflowDecideUrl) ?>"
     data-workflow-ack="<?= e($workflowAckUrl) ?>"
     data-related-po-url="<?= e($relatedPoDataUrl) ?>"
     data-related-po-status-url="<?= e($relatedPoStatusUrl) ?>"
     data-related-po-sent-log-url="<?= e($relatedPoSentLogUrl) ?>"
     data-search-po-url="<?= e($searchPoDataUrl) ?>"
     data-valuation-report-url="<?= e($valuationReportUrl) ?>"
     data-can-view="<?= $canView ? '1' : '0' ?>"
     data-can-pass-po="<?= $canPassPo ? '1' : '0' ?>"
     data-can-esign="<?= $canEsign ? '1' : '0' ?>"
     data-can-portal-revert="<?= $canPortalRevert ? '1' : '0' ?>"
     data-portal-revert-url="<?= e($portalRevertUrl) ?>"
     data-can-sent="<?= $canSentPage ? '1' : '0' ?>"
     data-can-assign="<?= $canAssign ? '1' : '0' ?>"
     data-can-validate="<?= $canValidate ? '1' : '0' ?>"
     data-can-workflow="<?= $canWorkflowPage ? '1' : '0' ?>"
     data-aside-dashboard="<?= $canAsideDashboard ? '1' : '0' ?>"
     data-aside-received="<?= $canAsideReceive ? '1' : '0' ?>"
     data-aside-sent="<?= $canAsideSent ? '1' : '0' ?>"
     data-aside-workflow="<?= $canAsideWorkflow ? '1' : '0' ?>"
     data-aside-approved="<?= $canAsideApproved ? '1' : '0' ?>"
     data-aside-related="<?= $canAsideRelated ? '1' : '0' ?>"
     data-aside-search="<?= $canAsideSearchPo ? '1' : '0' ?>"
     data-aside-valuation="<?= !empty($canAsideValuation) ? '1' : '0' ?>"
     data-aside-po-sale-costing="<?= $canAsidePoSaleCosting ? '1' : '0' ?>"
     data-psc-url="<?= e($poSaleCostingUrl) ?>"
     data-exiting-url="<?= e((string) ($exitingViewUrl ?? url('existing-view/exiting'))) ?>"
     data-aside-classic="<?= $canAsideClassicView ? '1' : '0' ?>">

    <?php
        // Soft panels (Related / Released lookup / Valuation): skip full-page boot spinner
        $startPanelHint = $startPanelHintEarly;
        if ($startPanelHint === 'search') {
            $startPanelHint = 'dashboard';
        }
        $skipBootLoader = (
            ($startPanelHint === 'related' && !empty($canAsideRelated))
            || ($startPanelHint === 'valuation' && !empty($canAsideValuation))
            || !empty($releasedLookupFirst)
        );
        $loaderVisible = !$skipBootLoader;
        $loaderAutoHide = true;
        $loaderMessage = 'Preparing PO eSign...';
        $loaderSteps = ['Connecting...', 'Loading PO eSign...', 'Preparing PO eSign...'];
    ?>
    <?php $relatedBrandOptions = is_array($brands ?? null) ? $brands : []; ?>
    <header class="rpt-bar">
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
            <div class="rpt-name pcb-bar-title" id="pocPageTitle"><strong>PO Costing</strong></div>
        </div>
        <?php $brandOptions = is_array($brands ?? null) ? $brands : []; ?>
        <?php if (!empty($canAsideDashboard)): ?>
        <?php
            require_once base_path('app/services/SapPurchaseOrderService.php');
            $bulkMatHeader = 'all';
            $bulkBrandOptions = $brandOptions;
            $bulkSelectedBrands = [];
            $bulkBrandCount = 0;
            $bulkBrandLabel = 'All Brands';
        ?>
        <form class="rpt-search prod-filters po-filters pcb-header-filters poc-released-header-filters" id="pcbFilterForm" autocomplete="off" novalidate aria-label="Released Po filters"<?= !empty($releasedLookupFirst) ? ' hidden' : '' ?>>
            <input type="hidden" name="view" value="costing">
            <div class="pcb-mat-seg" role="radiogroup" aria-label="Material type">
                <label class="pcb-mat-opt">
                    <input type="radio" name="pcb_mat" value="all" checked>
                    <span>All</span>
                </label>
                <label class="pcb-mat-opt">
                    <input type="radio" name="pcb_mat" value="fabric">
                    <span>Fabric</span>
                </label>
                <label class="pcb-mat-opt">
                    <input type="radio" name="pcb_mat" value="trims">
                    <span>Trims</span>
                </label>
            </div>
            <input type="hidden" id="pcbMat" name="mat_cat" value="all">
            <div class="po-multi-dropdown pcb-header-brand" id="pcbBrandDropdown" title="Filter by brand name">
                <input type="hidden" name="brand" id="pcbBrand" value="">
                <button type="button" class="po-multi-trigger" id="pcbBrandTrigger" aria-haspopup="true" aria-expanded="false" aria-label="Brand name">
                    <span class="material-icons-round po-multi-icon">sell</span>
                    <span class="po-multi-label" id="pcbBrandLabel"><?= e($bulkBrandLabel) ?></span>
                    <span class="po-multi-badge" id="pcbBrandBadge" style="display:none;">0</span>
                    <span class="material-icons-round po-multi-arrow">expand_more</span>
                </button>
                <div class="po-multi-menu" id="pcbBrandMenu" role="menu">
                    <div class="po-multi-search-wrap">
                        <span class="material-icons-round">search</span>
                        <input type="text" id="pcbBrandSearch" class="po-multi-search" placeholder="Search brands..." autocomplete="off">
                        <button type="button" id="pcbBrandSearchClear" class="po-multi-search-clear" style="display:none;" title="Clear search">
                            <span class="material-icons-round">close</span>
                        </button>
                    </div>
                    <div class="po-multi-actions">
                        <button type="button" class="po-multi-action-btn" id="pcbBrandSelectAll">Select All</button>
                        <span class="po-multi-action-dot">|</span>
                        <button type="button" class="po-multi-action-btn" id="pcbBrandClearAll">Clear</button>
                        <span class="po-multi-selected-info" id="pcbBrandCountInfo">
                            0 of <?= count($bulkBrandOptions) ?> selected
                        </span>
                    </div>
                    <div class="po-multi-list" id="pcbBrandList">
                        <?php foreach ($bulkBrandOptions as $b): ?>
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
                        <button type="button" class="po-multi-btn-cancel" id="pcbBrandCancel">Cancel</button>
                        <button type="button" class="po-multi-btn-apply" id="pcbBrandApply">
                            <span class="material-icons-round">check</span>
                            <span>Apply</span>
                        </button>
                    </div>
                </div>
            </div>
            <input type="hidden" id="pcbRange" name="range" value="all">
            <input type="hidden" id="pcbFrom" name="from" value="">
            <input type="hidden" id="pcbTo" name="to" value="">
            <label class="rpt-field po-direct-search pcb-header-search poc-released-po-search" title="Search PO number - Enter opens Costing Workbench">
                <span class="material-icons-round">search</span>
                <input type="search" id="pcbPoSearch" name="po_search" value=""
                       placeholder="Search PO #"
                       inputmode="numeric" maxlength="10" autocomplete="off"
                       aria-label="Search purchase order number">
            </label>
            <button type="button" class="poc-find-header-search" id="pcbPoSearchBtn"
                    title="Search PO - find in list or open Costing Workbench">
                <span class="material-icons-round">search</span>
                <span>Search</span>
            </button>
            <button type="button" class="pcb-back-lookup" id="pcbOpenLookup"
                    title="Back to filters" aria-label="Back to Released Po filters">
                <span class="material-icons-round" aria-hidden="true">arrow_back</span>
                <span>Back</span>
            </button>
        </form>
        <?php endif; ?>
        <?php if (!empty($canAsideValuation)):
            $pvrTodayMax = (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d');
        ?>
        <div class="rpt-search poc-valuation-header-filters" id="pocValuationHeaderFilters" hidden aria-label="PO Validation Report filters">
            <label class="rpt-field po-direct-search pvr-header-po" title="Filter by purchase order number">
                <span class="material-icons-round">search</span>
                <input type="search" id="pvrFilterPo" name="po" value=""
                       placeholder="Search PO # (e.g. 40000...)"
                       inputmode="numeric" maxlength="10" autocomplete="off"
                       aria-label="Purchase order number">
            </label>
            <label class="rpt-field pvr-header-range" title="Filter by date range">
                <span class="material-icons-round">date_range</span>
                <select id="pvrFilterRange" aria-label="Date range">
                    <option value="" selected>All dates</option>
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="this_week">This week</option>
                    <option value="previous_week">Previous week</option>
                    <option value="this_month">This month</option>
                    <option value="previous_month">Previous month</option>
                    <option value="custom">Custom date</option>
                </select>
            </label>
            <div class="pvr-custom-dates" id="pvrCustomDates" hidden>
                <label class="rpt-field pvr-header-date">
                    <span class="material-icons-round">event</span>
                    <input type="date" id="pvrFilterFrom" max="<?= e($pvrTodayMax) ?>" aria-label="From date">
                </label>
                <span class="pvr-date-sep">to</span>
                <label class="rpt-field pvr-header-date">
                    <span class="material-icons-round">event</span>
                    <input type="date" id="pvrFilterTo" max="<?= e($pvrTodayMax) ?>" aria-label="To date">
                </label>
            </div>
        </div>
        <?php endif; ?>
        <?php if (!empty($canAsideRelated)): ?>
        <form class="rpt-search poc-related-header-filters" id="pocRelatedHeaderFilters" autocomplete="off" hidden aria-label="Draft PO filters">
            <div class="poc-related-mat-seg" role="group" aria-label="Material category" title="Filter by Fabric, Trims, or All materials">
                <select id="pocRelatedMatCat" name="mat_cat" class="poc-related-mat-select" aria-label="Material category" hidden>
                    <option value="all" selected>All Materials</option>
                    <option value="fabric">Fabric</option>
                    <option value="trims">Trims</option>
                </select>
                <button type="button" class="poc-related-mat-opt is-active" data-mat="all" aria-pressed="true">All</button>
                <button type="button" class="poc-related-mat-opt" data-mat="fabric" aria-pressed="false">Fabric</button>
                <button type="button" class="poc-related-mat-opt" data-mat="trims" aria-pressed="false">Trims</button>
            </div>
            <div class="po-multi-dropdown poc-related-brand" id="pocRelatedBrandDropdown" title="Filter by brand name (multi-select)">
                <input type="hidden" name="brand" id="pocRelatedBrand" value="">
                <button type="button" class="po-multi-trigger" id="pocRelatedBrandTrigger" aria-haspopup="true" aria-expanded="false" aria-label="Brand name">
                    <span class="material-icons-round po-multi-icon">sell</span>
                    <span class="po-multi-label" id="pocRelatedBrandLabel">All Brands</span>
                    <span class="po-multi-badge" id="pocRelatedBrandBadge" style="display:none;">0</span>
                    <span class="material-icons-round po-multi-arrow">expand_more</span>
                </button>
                <div class="po-multi-menu" id="pocRelatedBrandMenu" role="menu">
                    <div class="po-multi-search-wrap">
                        <span class="material-icons-round">search</span>
                        <input type="text" id="pocRelatedBrandSearch" class="po-multi-search" placeholder="Search brands..." autocomplete="off">
                        <button type="button" id="pocRelatedBrandSearchClear" class="po-multi-search-clear" style="display:none;" title="Clear search">
                            <span class="material-icons-round">close</span>
                        </button>
                    </div>
                    <div class="po-multi-actions">
                        <button type="button" class="po-multi-action-btn" id="pocRelatedBrandSelectAll">Select All</button>
                        <span class="po-multi-action-dot">|</span>
                        <button type="button" class="po-multi-action-btn" id="pocRelatedBrandClearAll">Clear</button>
                        <span class="po-multi-selected-info" id="pocRelatedBrandCountInfo">0 of <?= count($relatedBrandOptions) ?> selected</span>
                    </div>
                    <div class="po-multi-list" id="pocRelatedBrandList">
                        <?php foreach ($relatedBrandOptions as $b): ?>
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
                        <button type="button" class="po-multi-btn-cancel" id="pocRelatedBrandCancel">Cancel</button>
                        <button type="button" class="po-multi-btn-apply" id="pocRelatedBrandApply">
                            <span class="material-icons-round">check</span>
                            <span>Apply</span>
                        </button>
                    </div>
                </div>
            </div>
            <button type="button" class="poc-related-clear" id="pocRelatedClearHeaderBtn" title="Clear Draft PO filters">
                <span class="material-icons-round">filter_alt_off</span>
                <span>Clear Filter</span>
            </button>
        </form>
        <?php endif; ?>
        <?php require base_path('app/views/partials/header_nav_right.php'); ?>
    </header>

    <div class="poc-body is-full-width">
        <aside class="poc-sidenav is-icons-only" aria-label="PO Costing sections">
            <nav class="poc-sidenav-menu" role="tablist" aria-label="PO Costing Sections">
                <?php if (!empty($canAsideClassicView)): ?>
                <a href="<?= e($existingViewUrl ?? url('existing-view')) ?>" class="poc-sidenav-item" data-access="classic_view"
                   title="Classic View — shown because Access Studio granted Classic View.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">table_view</span></span>
                    <span class="poc-sidenav-copy">Classic View</span>
                </a>
                <?php endif; ?>
                <?php if (!empty($canAsidePoSaleCosting)): ?>
                <a href="<?= e($poSaleCostingUrl) ?>" class="poc-sidenav-item" data-access="po_sale_costing"
                   title="Released PO — shown because Access Studio granted Released PO.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">assignment_turned_in</span></span>
                    <span class="poc-sidenav-copy">Released PO</span>
                </a>
                <?php endif; ?>
                <?php if ($canAsideReceive): ?>
                <a href="<?= e($panelHref('received')) ?>" class="poc-sidenav-item" data-poc-panel="received" data-access="receive" role="tab" aria-selected="false"
                   title="Receive PO - shown because Access Studio granted Receive. Inbox of POs sent / assigned to you.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">move_to_inbox</span></span>
                    <span class="poc-sidenav-copy">Receive PO</span>
                    <span class="poc-tab-badge is-recv" id="pocTabBadgeRecv">0</span>
                </a>
                <?php endif; ?>
                <?php if ($canAsideSent): ?>
                <a href="<?= e($panelHref('sent')) ?>" class="poc-sidenav-item" data-poc-panel="sent" data-access="sent" role="tab" aria-selected="false"
                   title="Sent PO - shown because Access Studio granted Sent. POs you forwarded or mailed.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">send</span></span>
                    <span class="poc-sidenav-copy">Sent PO</span>
                    <span class="poc-tab-badge is-sent" id="pocTabBadgeSent">0</span>
                </a>
                <?php endif; ?>
                <?php if ($canAsideWorkflow): ?>
                <a href="<?= e($panelHref('workflow')) ?>" class="poc-sidenav-item" data-poc-panel="workflow" data-access="workflow" role="tab" aria-selected="false"
                   title="Workflow - shown because Access Studio granted Workflow. Configure who reviews / approves POs.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">account_tree</span></span>
                    <span class="poc-sidenav-copy">Workflow</span>
                </a>
                <?php endif; ?>
                <?php if ($canAsideApproved): ?>
                <a href="<?= e($panelHref('approved')) ?>" class="poc-sidenav-item" data-poc-panel="approved" data-access="approved" role="tab" aria-selected="false"
                   title="Approved PO - shown because Access Studio granted Approved. Completed / approved purchase orders.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">verified</span></span>
                    <span class="poc-sidenav-copy">Approved PO</span>
                    <span class="poc-tab-badge is-approved" id="pocTabBadgeApproved">0</span>
                </a>
                <?php endif; ?>
                <?php if ($canAsideRelated): ?>
                <a href="<?= e($panelHref('related')) ?>" class="poc-sidenav-item" data-poc-panel="related" data-access="view" role="tab" aria-selected="false"
                   title="Draft PO - shown because Access Studio granted Draft PO. NotApproved / draft quotations from Z_QuotationZCostCom.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">link</span></span>
                    <span class="poc-sidenav-copy">Draft PO</span>
                </a>
                <?php endif; ?>
                <?php if (!empty($canAsideValuation)): ?>
                <a href="<?= e($panelHref('valuation')) ?>" class="poc-sidenav-item" data-poc-panel="valuation" data-access="valuation_report" role="tab" aria-selected="false"
                   title="PO Validation Report - Pending / Review / Released / Approved KPIs and validation activity.">
                    <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">fact_check</span></span>
                    <span class="poc-sidenav-copy">PO Validation Report</span>
                </a>
                <?php endif; ?>
            </nav>
        </aside>

        <main class="poc-landing" id="poCostingLanding">
            <!-- 1. Released Po - same UI as PO Validation bulk list -->
            <div class="poc-panel is-active" id="pocPanelDashboard" data-panel="dashboard">
                <?php if (!empty($canAsideDashboard)):
                    $releasedLookupBrands = is_array($brands ?? null) ? $brands : [];
                ?>
                <!-- First-screen filter modal (Fabric Utilization style) -->
                <main class="lookup poc-released-lookup" id="pocReleasedLookup" aria-label="Released Po filters"
                      <?= empty($releasedLookupFirst) ? 'hidden' : '' ?>>
                    <div class="lookup-orbs" aria-hidden="true"><span></span><span></span><span></span></div>
                    <div class="lookup-card poc-lk-card">
                        <p class="lookup-kicker">Released Po</p>
                        <h1>Find purchase orders</h1>
                        <p class="lookup-lede">Choose material type and brand, or enter a PO number from SAP.</p>

                        <form id="pocReleasedLookupForm" class="lookup-filters poc-lk-form" autocomplete="off" novalidate>
                            <div class="lookup-switch poc-released-mat-switch" role="radiogroup" aria-label="Material type">
                                <button type="button" class="poc-lk-mat on" data-mat="all" aria-pressed="true">All</button>
                                <button type="button" class="poc-lk-mat" data-mat="fabric" aria-pressed="false">Fabric</button>
                                <button type="button" class="poc-lk-mat" data-mat="trims" aria-pressed="false">Trims</button>
                            </div>
                            <input type="hidden" id="pocLkMat" name="mat_cat" value="all">

                            <div class="poc-lk-fields">
                                <div class="poc-lk-field-block">
                                    <span class="poc-lk-field-label">Brand</span>
                                    <div class="poc-lk-brand" id="pocLkBrandDropdown" title="Filter by brand name">
                                        <input type="hidden" name="brand" id="pocLkBrand" value="">
                                        <button type="button" class="lookup-so poc-lk-field poc-lk-brand-trigger" id="pocLkBrandTrigger"
                                                aria-haspopup="listbox" aria-expanded="false" aria-label="Brand name">
                                            <span class="material-icons-round" aria-hidden="true">sell</span>
                                            <span class="poc-lk-field-text" id="pocLkBrandLabel">All Brands</span>
                                            <span class="material-icons-round poc-lk-chevron" aria-hidden="true">expand_more</span>
                                        </button>
                                        <div class="poc-lk-dd" id="pocLkBrandMenu" role="listbox" aria-label="Brand" hidden>
                                            <div class="poc-lk-dd-search">
                                                <span class="material-icons-round" aria-hidden="true">search</span>
                                                <input type="text" id="pocLkBrandSearch" placeholder="Type to filter..." autocomplete="off">
                                                <button type="button" id="pocLkBrandSearchClear" class="poc-lk-dd-search-clear" hidden title="Clear search">
                                                    <span class="material-icons-round">close</span>
                                                </button>
                                            </div>
                                            <div class="poc-lk-dd-list" id="pocLkBrandList">
                                                <button type="button" class="poc-lk-dd-option is-checked" data-code="" data-name="all brands" role="option" aria-selected="true">
                                                    <span class="poc-lk-dd-name">All Brands</span>
                                                    <span class="material-icons-round poc-lk-dd-tick" aria-hidden="true">check</span>
                                                </button>
                                                <?php foreach ($releasedLookupBrands as $b): ?>
                                                    <?php
                                                    $bCode = (string) ($b['code'] ?? '');
                                                    $bName = (string) ($b['name'] ?? $bCode);
                                                    if ($bCode === '') {
                                                        continue;
                                                    }
                                                    ?>
                                                    <button type="button" class="poc-lk-dd-option" data-code="<?= e($bCode) ?>" data-name="<?= e(strtolower($bName)) ?>" role="option" aria-selected="false">
                                                        <span class="poc-lk-dd-name"><?= e($bName) ?></span>
                                                        <span class="poc-lk-dd-code"><?= e($bCode) ?></span>
                                                    </button>
                                                <?php endforeach; ?>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="poc-lk-field-block">
                                    <span class="poc-lk-field-label">Purchase order <em>optional</em></span>
                                    <label class="lookup-so poc-lk-field" title="Purchase order number">
                                        <span class="material-icons-round" aria-hidden="true">receipt_long</span>
                                        <input type="search" id="pocLkPo" name="po" value=""
                                               placeholder="e.g. 4000008635"
                                               inputmode="numeric" maxlength="10" autocomplete="off"
                                               aria-label="Purchase order number">
                                    </label>
                                </div>
                            </div>

                            <p class="date-error" role="alert" id="pocLkFormError" hidden></p>

                            <button class="rpt-btn lookup-submit poc-lk-submit" type="submit" id="pocLkShowBtn">
                                <span class="material-icons-round" aria-hidden="true">sync</span>
                                Show report
                            </button>
                            <button type="button" class="poc-lk-back" id="pocLkBackBtn" hidden>
                                Back to list
                            </button>
                        </form>
                    </div>
                </main>
                <?php endif; ?>

                <div class="poc-panel-frame is-native is-rpt-style is-released-po-frame" id="pocReleasedFrame">
                    <div class="rpt-alert" id="poAlert" hidden></div>
                    <?php if (!empty($canAsideDashboard)): ?>
                        <?php require base_path('app/views/reports/partials/po_costing_bulk.php'); ?>
                    <?php endif; ?>
                </div>
            </div>

            <!-- 2. Mailbox - Receive PO / Sent PO (switched via top tabs) -->
            <div class="poc-panel" id="pocPanelMailbox" data-panel="mailbox" hidden>
                <div class="poc-panel-frame is-native is-theme-receive is-rpt-style" id="pocMailboxFrame">
                    <span id="pocMailboxKicker" hidden>Receive PO</span>
                    <span id="pocMailboxTitle" hidden>Received PO list</span>

                    <div class="rpt-table-toolbar poc-mbox-toolbar">
                        <div class="rpt-tb-search">
                            <span class="material-icons-round rpt-search-ico">search</span>
                            <input type="search" id="pocMailboxSearch" class="rpt-tb-input"
                                   placeholder="Quick search table (PO, user, remarks)"
                                   inputmode="numeric" maxlength="40" autocomplete="off">
                        </div>
                        <div class="rpt-tb-actions">
                            <span class="rpt-tb-count" id="pocMailboxCount">-</span>
                            <span class="poc-mbox-pill is-ok" id="pocMboxPillOk" title="Received / Sent count">
                                <span class="material-icons-round">trending_up</span>
                                <span id="pocMboxPillOkText">0</span>
                            </span>
                            <span class="poc-mbox-pill is-warn" id="pocMboxPillWarn" title="Without remarks">
                                <span class="material-icons-round">trending_down</span>
                                <span id="pocMboxPillWarnText">0 no remarks</span>
                            </span>
                            <button type="button" class="rpt-tb-btn" id="pocMailboxRefresh" title="Refresh list">
                                <span class="material-icons-round">refresh</span>
                                <span>Refresh</span>
                            </button>
                        </div>
                    </div>

                    <div class="poc-approved-list poc-flow-list" id="pocMailboxList">
                        <div class="poc-aside-empty">Loading...</div>
                    </div>
                </div>
            </div>

            <!-- 3. Workflow Assignment (separate page) -->
            <div class="poc-panel" id="pocPanelWorkflow" data-panel="workflow" hidden>
                <div class="poc-panel-frame is-native is-theme-approved is-rpt-style is-po-flow" id="pocWorkflowFrame">
                    <?php $wfBrands = is_array($brands ?? null) ? $brands : []; ?>
                    <section class="pcw-workflow poc-flow-page is-classic" id="pocWorkflowPanel" aria-label="Workflow Assignment">
                        <header class="pcw-workflow-head">
                            <div class="pcw-workflow-head-left">
                                <span class="pcw-workflow-ico material-icons-round" aria-hidden="true">account_tree</span>
                                <div>
                                    <p class="pcw-workflow-kicker">PO Costing</p>
                                    <h3>Workflow Assignment</h3>
                                </div>
                            </div>
                            <div class="pcw-workflow-summary" id="pocWorkflowSummary" aria-live="polite">
                                <span class="pcw-wf-pill is-approver"><span class="material-icons-round">verified_user</span> <b id="pocWfApproverCount">0</b> approvers</span>
                                <span class="pcw-wf-pill is-daily"><span class="material-icons-round">today</span> <b id="pocWfDailyCount">0</b> daily report</span>
                                <span class="pcw-wf-pill is-mapping"><span class="material-icons-round">link_off</span> <b id="pocWfMappingCount">0</b> mapping brands</span>
                            </div>
                        </header>

                        <div class="pcw-workflow-grid">
                            <div class="pcw-workflow-card" data-role="approver">
                                <header class="pcw-workflow-card-head">
                                    <span class="material-icons-round">verified_user</span>
                                    <div>
                                        <strong>Approver Assignment</strong>
                                        <p>Multi-select portal users. When a PO enters the flow they get an approval request and can Approve / Reject with remarks.</p>
                                    </div>
                                </header>
                                <label class="pcw-workflow-search">
                                    <span class="material-icons-round" aria-hidden="true">search</span>
                                    <input type="search" id="pocWfApproverSearch" placeholder="Search users to add as Approver..." autocomplete="off">
                                </label>
                                <div class="pcw-workflow-suggest" id="pocWfApproverSuggest" hidden role="listbox"></div>
                                <div class="pcw-workflow-chips" id="pocWfApproverChips" aria-label="Selected approvers"></div>
                                <ul class="pcw-workflow-status-list" id="pocWfApproverStatus" aria-label="Configured approvers"></ul>
                            </div>

                            <div class="pcw-workflow-card" data-role="daily_report">
                                <header class="pcw-workflow-card-head">
                                    <span class="material-icons-round">today</span>
                                    <div>
                                        <strong>Daily Report Assignment</strong>
                                        <p>Portal users or external emails. Auto-sends the <strong>Released PO</strong> Daily Report (Total / Valid / Need to Review / Mapping Required) at <strong>11:00 PM IST</strong>.</p>
                                    </div>
                                </header>
                                <label class="pcw-workflow-search">
                                    <span class="material-icons-round" aria-hidden="true">alternate_email</span>
                                    <input type="search" id="pocWfDailySearch" placeholder="Search users or type an external email..." autocomplete="off">
                                </label>
                                <div class="pcw-workflow-suggest" id="pocWfDailySuggest" hidden role="listbox"></div>
                                <div class="pcw-workflow-chips" id="pocWfDailyChips" aria-label="Selected daily report recipients"></div>
                                <ul class="pcw-workflow-status-list" id="pocWfDailyStatus" aria-label="Configured daily report recipients"></ul>
                            </div>

                            <div class="pcw-workflow-card is-mapping-required" data-role="mapping_required" id="pocWfMappingCard">
                                <header class="pcw-workflow-card-head">
                                    <span class="material-icons-round">link_off</span>
                                    <div>
                                        <strong>Mapping Required Assignment</strong>
                                        <p>Brand-wise recipients. Auto-calls the Mapping Required API and emails those brands at <strong>11:00 PM IST</strong> (same schedule as Daily Report).</p>
                                    </div>
                                </header>
                                <div class="pcw-wf-map-toolbar">
                                    <label class="pcw-wf-brand-select">
                                        <span>Brand</span>
                                        <select id="pocWfMappingBrand" aria-label="Select brand for Mapping Required recipients">
                                            <option value="">Select brand…</option>
                                            <?php foreach ($wfBrands as $b):
                                                $code = trim((string) ($b['code'] ?? ''));
                                                $name = trim((string) ($b['name'] ?? $code));
                                                if ($code === '') continue;
                                            ?>
                                                <option value="<?= e($code) ?>"><?= e($code . ($name !== '' && strcasecmp($name, $code) !== 0 ? ' — ' . $name : '')) ?></option>
                                            <?php endforeach; ?>
                                        </select>
                                    </label>
                                    <label class="pcw-workflow-search is-map">
                                        <span class="material-icons-round" aria-hidden="true">person_search</span>
                                        <input type="search" id="pocWfMappingSearch" placeholder="Search users or type an external email…" autocomplete="off" disabled>
                                    </label>
                                </div>
                                <div class="pcw-workflow-suggest" id="pocWfMappingSuggest" hidden role="listbox"></div>
                                <div class="pcw-workflow-chips" id="pocWfMappingChips" aria-label="Selected Mapping Required recipients for brand"></div>
                                <ul class="pcw-workflow-status-list" id="pocWfMappingStatus" aria-label="Brand-wise Mapping Required configuration"></ul>
                            </div>
                        </div>

                        <footer class="pcw-workflow-foot">
                            <p class="pcw-workflow-msg" id="pocWorkflowMsg" role="status" hidden></p>
                            <div class="pcw-workflow-actions">
                                <button type="button" class="rpt-tb-btn rpt-tb-btn-primary" id="pocWfSaveFlowBtn"
                                        title="Save Approver, Daily Report, and Mapping Required brand config">
                                    <span class="pcw-wf-spin" aria-hidden="true"></span>
                                    <span class="material-icons-round pcw-wf-ico">save</span>
                                    <span class="pcw-wf-label">Save Workflow Configuration</span>
                                </button>
                            </div>
                        </footer>
                    </section>
                </div>
            </div>

            <!-- 4. Approved PO (separate page) -->
            <div class="poc-panel" id="pocPanelApproved" data-panel="approved" hidden>
                <div class="poc-panel-frame is-native is-theme-approved is-rpt-style" id="pocApprovedFrame">
                    <div class="rpt-table-toolbar poc-mbox-toolbar">
                        <div class="rpt-tb-search">
                            <span class="material-icons-round rpt-search-ico">search</span>
                            <input type="search" id="pocApprovedSearch" class="rpt-tb-input"
                                   placeholder="Search approved history (PO, user, note)"
                                   maxlength="40" autocomplete="off">
                        </div>
                        <div class="rpt-tb-actions">
                            <span class="rpt-tb-count" id="pocApprovedCount">-</span>
                            <span class="poc-mbox-pill is-ok" id="pocApprovedPillOk" title="Approved count">
                                <span class="material-icons-round">verified</span>
                                <span id="pocApprovedPillOkText">0 approved</span>
                            </span>
                            <button type="button" class="rpt-tb-btn" id="pocApprovedRefresh" title="Refresh list">
                                <span class="material-icons-round">refresh</span>
                                <span>Refresh</span>
                            </button>
                        </div>
                    </div>
                    <div class="poc-approved-list poc-flow-list" id="pocApprovedList" role="list">
                        <div class="poc-aside-empty">Loading approved POs...</div>
                    </div>
                </div>
            </div>

            <!-- 5. Related PO - NotApproved from Z_QuotationZCostCom -->
            <?php if ($canAsideRelated): ?>
                <?php require base_path('app/views/reports/partials/po_related.php'); ?>
            <?php endif; ?>

            <!-- 6. PO Valuation Report - KPIs + PO-wise log activity -->
            <?php if (!empty($canAsideValuation)): ?>
                <?php require base_path('app/views/reports/partials/po_valuation_report.php'); ?>
            <?php endif; ?>
        </main>
    </div>

    <?php require base_path('app/views/reports/partials/po_sent_modal.php'); ?>
    <?php if (!empty($canAsideValuation)): ?>
    <div class="pvr-modal" id="pvrActivityModal" hidden aria-hidden="true">
        <div class="pvr-modal-backdrop" id="pvrModalBackdrop"></div>
        <div class="pvr-modal-card" role="dialog" aria-modal="true" aria-labelledby="pvrModalTitle">
            <div class="pvr-modal-head">
                <div>
                    <p class="pvr-modal-kicker">Validation timeline</p>
                    <h3 id="pvrModalTitle">PO -</h3>
                </div>
                <button type="button" class="pvr-modal-close" id="pvrModalClose" title="Close" aria-label="Close">
                    <span class="material-icons-round">close</span>
                </button>
            </div>
            <div class="pvr-modal-body" id="pvrModalBody"></div>
        </div>
    </div>
    <?php endif; ?>
    <?php require base_path('app/views/partials/footer.php'); ?>
</div>

<script>
(function () {
    // Named window so workbench Back can focus this tab and close without reload
    try { window.name = 'sap_reports_po_costing'; } catch (e) {}
    // Workbench Back posts here -> focus this already-open Released Po tab
    try {
        var poNavBc = new BroadcastChannel('sap_reports_po_nav');
        poNavBc.onmessage = function (ev) {
            var data = ev && ev.data;
            if (!data || data.type !== 'focus-released-po') return;
            try { window.focus(); } catch (err) {}
            try {
                if (document.hidden && typeof document.hasFocus === 'function') {
                    window.focus();
                }
            } catch (err2) {}
        };
    } catch (bcErr) {}

    var page = document.getElementById('poCostingPage');
    if (!page) return;

    var form = null;
    var findHeaderFilters = document.getElementById('pcbFilterForm');
    var poInput = null;
    var matSel = null;
    var brandSel = null;
    var formError = null;
    var poBaseUrl = page.getAttribute('data-po-base') || '';
    var poSaleCostingUrl = page.getAttribute('data-psc-url') || '';
    var canPoSaleCosting = page.getAttribute('data-aside-po-sale-costing') !== '0';
    var exitingViewUrl = page.getAttribute('data-exiting-url') || '';
    var canClassicView = page.getAttribute('data-aside-classic') !== '0';
    var passLogUrl = page.getAttribute('data-pass-log') || '';
    var passLogPageUrl = page.getAttribute('data-pass-log-page') || '';
    var sentBoxUrl = page.getAttribute('data-sent-box') || '';
    var pdfBaseUrl = page.getAttribute('data-pdf-url') || '';
    var sendMailUrl = page.getAttribute('data-send-mail') || '';
    var usersUrl = page.getAttribute('data-users-url') || '';
    var workflowUrl = page.getAttribute('data-workflow-url') || '';
    var workflowSaveUrl = page.getAttribute('data-workflow-save') || '';
    var workflowNotifyUrl = page.getAttribute('data-workflow-notify') || '';
    var workflowDecideUrl = page.getAttribute('data-workflow-decide') || '';
    var canEsign = page.getAttribute('data-can-esign') !== '0';
    var canAssign = page.getAttribute('data-can-assign') !== '0';
    var canWorkflow = page.getAttribute('data-can-workflow') !== '0';
    var asideAccess = {
        dashboard: page.getAttribute('data-aside-dashboard') !== '0',
        received: page.getAttribute('data-aside-received') !== '0',
        sent: page.getAttribute('data-aside-sent') !== '0',
        workflow: page.getAttribute('data-aside-workflow') !== '0',
        approved: page.getAttribute('data-aside-approved') !== '0',
        related: page.getAttribute('data-aside-related') !== '0',
        search: page.getAttribute('data-aside-search') !== '0',
        valuation: page.getAttribute('data-aside-valuation') !== '0',
        mailbox: page.getAttribute('data-aside-received') !== '0' || page.getAttribute('data-aside-sent') !== '0'
    };
    function firstAllowedPanel() {
        if (asideAccess.received) return 'received';
        if (asideAccess.sent) return 'sent';
        if (asideAccess.workflow) return 'workflow';
        if (asideAccess.approved) return 'approved';
        if (asideAccess.related) return 'related';
        if (asideAccess.valuation) return 'valuation';
        if (asideAccess.dashboard) return 'dashboard';
        return 'received';
    }
    function canOpenPanel(name) {
        var k = String(name || '');
        if (k === 'flow') k = 'workflow';
        if (k === 'dashboard' || k === 'search') return false; // pages removed
        if (k === 'mailbox') return !!asideAccess.mailbox;
        return !!asideAccess[k];
    }
    var navBtns = page.querySelectorAll('[data-poc-panel]');
    var panels = page.querySelectorAll('.poc-panel');
    var approvedList = document.getElementById('pocApprovedList');
    var approvedCount = document.getElementById('pocApprovedCount');
    var approvedSearch = document.getElementById('pocApprovedSearch');
    var approvedRefresh = document.getElementById('pocApprovedRefresh');
    var mailboxFrame = document.getElementById('pocMailboxFrame');
    var mailboxList = document.getElementById('pocMailboxList');
    var mailboxCount = document.getElementById('pocMailboxCount');
    var mailboxSearch = document.getElementById('pocMailboxSearch');
    var mailboxRefresh = document.getElementById('pocMailboxRefresh');
    var mailboxTitle = document.getElementById('pocMailboxTitle');
    var mailboxKicker = document.getElementById('pocMailboxKicker');
    var mailboxHeroIco = null;

    var tabBadgeRecv = document.getElementById('pocTabBadgeRecv');
    var tabBadgeSent = document.getElementById('pocTabBadgeSent');
    var tabBadgeApproved = document.getElementById('pocTabBadgeApproved');

    /** @type {Array<Record<string, mixed>>} */
    var approvedRows = [];
    /** @type {Array<Record<string, mixed>>} */
    var receivedRows = [];
    /** @type {Array<Record<string, mixed>>} */
    var sentRows = [];
    var boxLoaded = { received: false, sent: false };
    var approvedLoaded = false;
    var mailboxTab = 'received';

    function updateTabBadges() {
        if (tabBadgeRecv) tabBadgeRecv.textContent = String(receivedRows.length || 0);
        if (tabBadgeSent) tabBadgeSent.textContent = String(sentRows.length || 0);
        if (tabBadgeApproved) tabBadgeApproved.textContent = String(approvedRows.length || 0);
    }

    function pdfUrlFor(po) {
        var digits = String(po || '').replace(/\D/g, '');
        if (!digits) return '#';
        try {
            var u = new URL(pdfBaseUrl || (poBaseUrl.replace(/\/?$/, '') + '/pdf'), window.location.origin);
            if (!pdfBaseUrl) {
                u = new URL(String(poBaseUrl || 'purchase-order').replace(/\/?$/, '') + '/pdf', window.location.origin);
            }
            u.searchParams.set('po', digits);
            // Chrome built-in PDF viewer only
            return u.toString();
        } catch (_) {
            return (pdfBaseUrl || 'purchase-order/pdf') + '?po=' + encodeURIComponent(digits);
        }
    }

    function bindFlowCardActions(listEl) {
        if (!listEl) return;
        listEl.querySelectorAll('[data-open-po]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                openPo(btn.getAttribute('data-open-po') || '');
            });
        });
        listEl.querySelectorAll('[data-open-pdf]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                var href = btn.getAttribute('href') || pdfUrlFor(btn.getAttribute('data-open-pdf') || '');
                if (href && href !== '#') window.open(href, '_blank', 'noopener');
            });
        });
        listEl.querySelectorAll('[data-open-sent]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                openSentModal(btn.getAttribute('data-open-sent') || '');
            });
        });
        listEl.querySelectorAll('[data-open-esign]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                openEsignPo(btn.getAttribute('data-open-esign') || '');
            });
        });
        listEl.querySelectorAll('.poc-mailbox-row').forEach(function (card) {
            card.addEventListener('click', function (e) {
                if (e.target.closest('a,button')) return;
                openPo(card.getAttribute('data-po') || '');
            });
            card.addEventListener('keydown', function (e) {
                if (e.target.closest('a,button')) return;
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                openPo(card.getAttribute('data-po') || '');
            });
        });
    }

    function sentShowError(msg) {
        var el = document.getElementById('pcwSentError');
        if (!el) return;
        el.textContent = msg || '';
        el.hidden = !msg;
    }

    var sentUsersCache = [];
    var sentUserActiveIdx = -1;

    function clearSentUserSelection(keepQuery) {
        var combo = document.getElementById('pcwSentUserCombo');
        var hiddenId = document.getElementById('pcwSentUser');
        var hiddenName = document.getElementById('pcwSentUsername');
        var search = document.getElementById('pcwSentUserSearch');
        var clearBtn = document.getElementById('pcwSentUserClear');
        var emailEl = document.getElementById('pcwSentEmail');
        if (hiddenId) hiddenId.value = '';
        if (hiddenName) hiddenName.value = '';
        if (!keepQuery && search) search.value = '';
        if (emailEl) emailEl.value = '';
        if (clearBtn) clearBtn.hidden = true;
        if (combo) combo.classList.remove('is-invalid');
        sentShowError('');
    }

    function closeSentUserList() {
        var combo = document.getElementById('pcwSentUserCombo');
        var search = document.getElementById('pcwSentUserSearch');
        var list = document.getElementById('pcwSentUserList');
        if (list) list.hidden = true;
        if (combo) combo.classList.remove('is-open');
        if (search) search.setAttribute('aria-expanded', 'false');
        sentUserActiveIdx = -1;
    }

    function openSentUserList() {
        var combo = document.getElementById('pcwSentUserCombo');
        var search = document.getElementById('pcwSentUserSearch');
        var list = document.getElementById('pcwSentUserList');
        if (!list) return;
        list.hidden = false;
        if (combo) combo.classList.add('is-open');
        if (search) search.setAttribute('aria-expanded', 'true');
    }

    function setSentUserSelection(user) {
        var combo = document.getElementById('pcwSentUserCombo');
        var hiddenId = document.getElementById('pcwSentUser');
        var hiddenName = document.getElementById('pcwSentUsername');
        var search = document.getElementById('pcwSentUserSearch');
        var clearBtn = document.getElementById('pcwSentUserClear');
        var emailEl = document.getElementById('pcwSentEmail');
        if (!user) {
            clearSentUserSelection(false);
            return;
        }
        if (hiddenId) hiddenId.value = String(user.id || '');
        if (hiddenName) hiddenName.value = String(user.username || '');
        if (search) search.value = String(user.username || '');
        if (emailEl) emailEl.value = String(user.email || '');
        if (clearBtn) clearBtn.hidden = !user.id;
        if (combo) combo.classList.remove('is-invalid');
        sentShowError('');
        closeSentUserList();
    }

    function filteredSentUsers(query) {
        var q = String(query || '').trim().toLowerCase();
        if (!q) return sentUsersCache.slice(0, 80);
        return sentUsersCache.filter(function (u) {
            return (String(u.username) + ' ' + String(u.email) + ' ' + String(u.id)).toLowerCase().indexOf(q) !== -1;
        }).slice(0, 80);
    }

    function highlightSentUserOption() {
        var list = document.getElementById('pcwSentUserList');
        if (!list) return;
        var options = list.querySelectorAll('.pcw-sent-combo-option');
        options.forEach(function (el, i) {
            el.classList.toggle('is-active', i === sentUserActiveIdx);
        });
        var active = list.querySelector('.pcw-sent-combo-option.is-active');
        if (active && typeof active.scrollIntoView === 'function') {
            active.scrollIntoView({ block: 'nearest' });
        }
    }

    function renderSentUserList(query, openIfNeeded) {
        var list = document.getElementById('pcwSentUserList');
        if (!list) return;
        var rows = filteredSentUsers(query);
        var selectedId = String((document.getElementById('pcwSentUser') || {}).value || '');
        if (!rows.length) {
            list.innerHTML = '<li class="pcw-sent-combo-empty">No matching users</li>';
        } else {
            list.innerHTML = rows.map(function (u, i) {
                var selected = selectedId && selectedId === String(u.id);
                return '<li class="pcw-sent-combo-option' + (selected ? ' is-selected' : '') + '" role="option"'
                    + ' data-idx="' + i + '" data-id="' + esc(u.id) + '" data-username="' + esc(u.username) + '" data-email="' + esc(u.email) + '"'
                    + ' aria-selected="' + (selected ? 'true' : 'false') + '">'
                    + '<span class="pcw-sent-combo-name">' + esc(u.username) + '</span>'
                    + (u.email ? '<span class="pcw-sent-combo-email">' + esc(u.email) + '</span>' : '')
                    + '</li>';
            }).join('');
        }
        sentUserActiveIdx = rows.length ? 0 : -1;
        highlightSentUserOption();
        if (openIfNeeded !== false) openSentUserList();
    }

    function pickSentUserFromOption(el) {
        if (!el) return;
        setSentUserSelection({
            id: el.getAttribute('data-id') || '',
            username: el.getAttribute('data-username') || '',
            email: el.getAttribute('data-email') || ''
        });
    }

    async function loadSentUsers() {
        var search = document.getElementById('pcwSentUserSearch');
        if (!search || !usersUrl) return;
        try {
            var res = await fetch(usersUrl + '?limit=80&_=' + Date.now(), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store'
            });
            var json = await res.json();
            var users = Array.isArray(json && json.data && json.data.users) ? json.data.users : [];
            sentUsersCache = users.map(function (u) {
                return {
                    id: String(u.id != null ? u.id : (u.user_id != null ? u.user_id : (u.username || ''))),
                    username: String(u.username || u.name || u.id || ''),
                    email: String(u.email || '')
                };
            }).filter(function (u) { return u.id || u.username; });
            var prevId = String((document.getElementById('pcwSentUser') || {}).value || '');
            if (prevId) {
                var match = sentUsersCache.find(function (u) { return u.id === prevId; });
                if (match) setSentUserSelection(match);
            }
            renderSentUserList(search.value || '', false);
            closeSentUserList();
        } catch (_) { /* keep options */ }
    }

    function openSentModal(po) {
        var digits = String(po || '').replace(/\D/g, '');
        var shell = document.getElementById('pcwSentModal');
        if (!shell || !digits) return;
        var poHidden = document.getElementById('pcwSentPo');
        var poLabel = document.getElementById('pcwSentPoLabel');
        var remarksEl = document.getElementById('pcwSentRemarks');
        var statusEl = document.getElementById('pcwSentStatus');
        var searchEl = document.getElementById('pcwSentUserSearch');
        if (poHidden) poHidden.value = digits;
        if (poLabel) poLabel.textContent = 'PO ' + digits;
        if (remarksEl) {
            remarksEl.value = '';
            remarksEl.classList.remove('is-invalid');
        }
        if (statusEl) {
            statusEl.value = '';
            statusEl.classList.remove('is-invalid');
        }
        clearSentUserSelection(false);
        var combo = document.getElementById('pcwSentUserCombo');
        if (combo) combo.classList.remove('is-invalid');
        sentShowError('');
        shell.hidden = false;
        shell.setAttribute('aria-hidden', 'false');
        document.body.classList.add('pcw-sent-open');
        requestAnimationFrame(function () { shell.classList.add('is-open'); });
        void loadSentUsers();
        setTimeout(function () { if (searchEl) searchEl.focus(); }, 40);
    }

    function closeSentModal() {
        var shell = document.getElementById('pcwSentModal');
        if (!shell) return;
        closeSentUserList();
        shell.classList.remove('is-open');
        shell.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('pcw-sent-open');
        setTimeout(function () { shell.hidden = true; }, 200);
    }

    async function submitSentMail() {
        var poHidden = document.getElementById('pcwSentPo');
        var hiddenId = document.getElementById('pcwSentUser');
        var hiddenName = document.getElementById('pcwSentUsername');
        var searchEl = document.getElementById('pcwSentUserSearch');
        var combo = document.getElementById('pcwSentUserCombo');
        var emailEl = document.getElementById('pcwSentEmail');
        var remarksEl = document.getElementById('pcwSentRemarks');
        var statusEl = document.getElementById('pcwSentStatus');
        var btn = document.getElementById('pcwSentSubmit');
        var po = String((poHidden && poHidden.value) || '').replace(/\D/g, '');
        var userId = String((hiddenId && hiddenId.value) || '').trim();
        var username = String((hiddenName && hiddenName.value) || (searchEl && searchEl.value) || '').trim();
        var email = String((emailEl && emailEl.value) || '').trim();
        var remarks = String((remarksEl && remarksEl.value) || '').trim();
        var status = String((statusEl && statusEl.value) || '').trim();
        if (combo) combo.classList.remove('is-invalid');
        if (statusEl) statusEl.classList.remove('is-invalid');
        if (remarksEl) remarksEl.classList.remove('is-invalid');
        sentShowError('');

        if (!po) {
            sentShowError('Purchase order is missing.');
            return;
        }
        if (!userId && !username) {
            if (combo) combo.classList.add('is-invalid');
            if (searchEl) searchEl.focus();
            sentShowError('Select a username.');
            return;
        }
        if (!status) {
            if (statusEl) {
                statusEl.classList.add('is-invalid');
                statusEl.focus();
            }
            sentShowError('Enter a status.');
            return;
        }
        if (!remarks) {
            if (remarksEl) {
                remarksEl.classList.add('is-invalid');
                remarksEl.focus();
            }
            sentShowError('Note is required.');
            return;
        }
        if (!sendMailUrl) {
            sentShowError('Send mail endpoint is missing.');
            return;
        }

        if (btn && (btn.classList.contains('is-loading') || btn.disabled)) return;
        var label = btn ? btn.querySelector('.pcw-sent-submit-label') : null;
        var cancelBtn = document.getElementById('pcwSentCancel');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('is-loading');
            btn.setAttribute('aria-busy', 'true');
        }
        if (label) label.textContent = 'Sending...';
        if (cancelBtn) cancelBtn.disabled = true;
        try {
            var res = await fetch(sendMailUrl, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    po: po,
                    user_id: userId,
                    username: username,
                    email: email,
                    remarks: remarks,
                    note: remarks,
                    status: status
                })
            });
            var json = await res.json();
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || ('HTTP ' + res.status));
            }
            var toName = String((json.data && json.data.username) || username);
            var toEmail = String((json.data && json.data.email) || email);
            closeSentModal();
            var toast = document.createElement('div');
            var mailOk = json.email_sent !== false && !json.warning;
            toast.className = mailOk ? 'pcw-toast is-ok' : 'pcw-toast is-warn';
            toast.textContent = String(json.message || (mailOk
                ? ('Mail sent to ' + toName + ' (' + toEmail + ')')
                : ('Saved for ' + toName + ', but email was not delivered')));
            document.body.appendChild(toast);
            setTimeout(function () { toast.remove(); }, mailOk ? 4200 : 7000);
            boxLoaded.sent = false;
            boxLoaded.received = false;
            if (mailboxTab === 'sent' || mailboxTab === 'received') {
                loadBox(mailboxTab, true);
            }
            try {
                if (window.pocRelatedPo && typeof window.pocRelatedPo.load === 'function') {
                    window.pocRelatedPo.load(true);
                }
            } catch (_) {}
        } catch (err) {
            sentShowError(String((err && err.message) || 'Could not send mail'));
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('is-loading');
                btn.removeAttribute('aria-busy');
            }
            if (label) label.textContent = 'Send mail';
            if (cancelBtn) cancelBtn.disabled = false;
        }
    }

    function showError(msg) {
        if (!formError) return;
        formError.textContent = msg || '';
        formError.hidden = !msg;
    }

    function clearPo() {
        // no-op (PO number input removed from Find PO page)
    }

    function clearFilters() {
        if (matSel) matSel.value = 'all';
        if (brandSel) brandSel.value = '';
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function openPo(po) {
        var digits = String(po || '').replace(/\D/g, '');
        if (!digits) return;
        // PO number / Eye → Exiting view (Classic View) for this PO in a new tab
        if (canClassicView && exitingViewUrl) {
            var ev = new URL(exitingViewUrl, window.location.origin);
            ev.searchParams.set('po', digits);
            window.open(ev.toString(), '_blank', 'noopener');
            return;
        }
        // Fallback: PO Sale Costing detail
        if (canPoSaleCosting && poSaleCostingUrl) {
            var psc = new URL(poSaleCostingUrl, window.location.origin);
            psc.searchParams.set('po', digits);
            window.open(psc.toString(), '_blank', 'noopener');
            return;
        }
        var url = new URL(poBaseUrl || window.location.href, window.location.origin);
        url.searchParams.set('view', 'costing');
        url.searchParams.set('po', digits);
        window.open(url.toString(), '_blank', 'noopener');
    }

    function openEsignPo(po) {
        if (!canEsign) {
            alert('You do not have eSign access for PO Costing.');
            return;
        }
        var digits = String(po || '').replace(/\D/g, '');
        if (!digits) return;
        var url = new URL(poBaseUrl || window.location.href, window.location.origin);
        url.searchParams.set('view', 'costing');
        url.searchParams.set('po', digits);
        url.searchParams.set('open', 'esign');
        window.open(url.toString(), '_blank', 'noopener');
    }

    function filterBoxRows(rows) {
        var q = String(mailboxSearch && mailboxSearch.value || '').trim().toLowerCase();
        if (!q) return rows;
        return rows.filter(function (r) {
            var poMatch = String(r.purchase_order || '').replace(/\D/g, '').indexOf(q.replace(/\D/g, '')) >= 0;
            var userMatch = String(r.to_username || r.from_username || '').toLowerCase().indexOf(q) >= 0;
            var remarksMatch = String(r.remarks || '').toLowerCase().indexOf(q) >= 0;
            var statusMatch = String(r.status || r.esign_status || r.approve_status || r.workflow_status || '').toLowerCase().indexOf(q) >= 0;
            return poMatch || userMatch || remarksMatch || statusMatch;
        });
    }

    function formatMailboxWhen(raw) {
        var s = String(raw || '').trim();
        if (!s) return '-';
        // Prefer DD/MM/YYYY HH:MM (Received PO list style)
        var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
        if (m) return m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5];
        var d = new Date(s.replace(' ', 'T'));
        if (!isNaN(d.getTime())) {
            var pad = function (n) { return n < 10 ? '0' + n : String(n); };
            return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear()
                + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }
        return s;
    }

    function formatApprovedWhen(raw) {
        var s = String(raw || '').trim();
        if (!s) return '-';
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
        if (m) return m[3] + '-' + months[Number(m[2]) - 1] + '-' + m[1] + ' ' + m[4] + ':' + m[5];
        return formatMailboxWhen(s);
    }

    function updateMailboxSummary(kind, rows, visible) {
        var isRecv = kind === 'received';
        var list = Array.isArray(rows) ? rows : [];
        var vis = Array.isArray(visible) ? visible : list;
        var withRemarks = 0;
        list.forEach(function (r) {
            if (String(r.remarks || '').trim()) withRemarks += 1;
        });
        var noRemarks = Math.max(0, list.length - withRemarks);
        var pillOk = document.getElementById('pocMboxPillOkText');
        var pillWarn = document.getElementById('pocMboxPillWarnText');
        if (mailboxCount) {
            mailboxCount.textContent = vis.length
                ? ('Showing ' + vis.length + ' of ' + list.length + ' lines')
                : (list.length ? 'Showing 0 of ' + list.length + ' lines' : 'Showing 0 of 0 lines');
        }
        if (pillOk) pillOk.textContent = list.length + (isRecv ? ' received' : ' sent');
        if (pillWarn) pillWarn.textContent = noRemarks + ' no note';
    }

    function syncMailboxChrome(kind) {
        var isRecv = kind === 'received';
        mailboxTab = isRecv ? 'received' : 'sent';
        if (mailboxFrame) {
            mailboxFrame.classList.toggle('is-theme-receive', isRecv);
            mailboxFrame.classList.toggle('is-theme-sent', !isRecv);
            mailboxFrame.classList.add('is-rpt-style');
        }
        if (mailboxTitle) mailboxTitle.textContent = isRecv ? 'Received PO list' : 'Sent PO list';
        if (mailboxKicker) mailboxKicker.textContent = isRecv ? 'Receive PO' : 'Sent PO';
        navBtns.forEach(function (b) {
            var p = b.getAttribute('data-poc-panel');
            b.classList.toggle('is-active', p === mailboxTab);
            b.setAttribute('aria-selected', p === mailboxTab ? 'true' : 'false');
        });
    }

    function renderBoxList(kind) {
        var isRecv = kind === 'received';
        var rows = isRecv ? receivedRows : sentRows;
        if (!mailboxList) return;
        var list = filterBoxRows(rows);
        updateMailboxSummary(kind, rows, list);
        updateTabBadges();

        if (!rows.length) {
            mailboxList.innerHTML = '<div class="poc-empty-state">' +
                '<div class="poc-empty-ico ' + (isRecv ? 'is-recv' : 'is-sent') + '"><span class="material-icons-round">' + (isRecv ? 'move_to_inbox' : 'send') + '</span></div>' +
                '<h3>' + (isRecv ? 'No POs waiting for your action.' : 'No POs sent yet') + '</h3>' +
                '<p>' + (isRecv ? 'Incoming purchase orders forwarded or assigned to you will appear here.' : 'Purchase orders forwarded to other users will be tracked here.') + '</p>' +
                '</div>';
            return;
        }
        if (!list.length) {
            mailboxList.innerHTML = '<div class="poc-empty-state">' +
                '<div class="poc-empty-ico"><span class="material-icons-round">search_off</span></div>' +
                '<h3>No matching purchase orders</h3>' +
                '<p>Try adjusting your search criteria above.</p>' +
                '</div>';
            return;
        }
        var peerLabel = isRecv ? 'From' : 'To';
        var defaultStatus = isRecv ? 'Received' : 'Sent';

        var bodyHtml = list.map(function (r, i) {
            var po = String(r.purchase_order || '').replace(/\D/g, '');
            var when = formatMailboxWhen(r.created_at);
            var peerName = isRecv ? String(r.from_username || '-') : String(r.to_username || '-');
            var poType = String(r.po_type || r.mat_category || r.material_type || '').trim().toUpperCase() || '-';
            var remarks = String(r.remarks || '').trim() || '-';
            var rowStatus = String(r.status || '').trim();
            if (!rowStatus || /^sent$/i.test(rowStatus)) rowStatus = defaultStatus;
            var esignStatus = String(r.esign_status || '').trim();
            var approveStatus = String(r.approve_status || '').trim();
            var validateStatus = String(r.validate_status || '').trim();
            var workflow = String(r.workflow_status || approveStatus || esignStatus || validateStatus || '').trim();
            if (!workflow) workflow = 'Not Started';
            var wfFail = /fail/i.test(workflow);
            var wfPending = /not\s*started/i.test(workflow);
            var wfClass = 'poc-rpt-status' + (wfFail ? ' is-fail' : (wfPending ? ' is-pending' : (esignStatus ? ' is-esign' : (approveStatus ? ' is-ok' : ''))));
            var pdfHref = esc(pdfUrlFor(po));
            return '<tr class="poc-mailbox-row ' + (isRecv ? 'is-receive' : 'is-sent') + '" data-po="' + esc(po) + '" tabindex="0">' +
                '<td class="sno" data-label="S.No">' + (i + 1) + '</td>' +
                '<td data-label="Purchase Order"><a class="poc-rpt-link" href="javascript:void(0)" data-open-po="' + esc(po) + '">' + esc(po) + '</a></td>' +
                '<td data-label="' + peerLabel + '">' + esc(peerName) + '</td>' +
                '<td data-label="PO Type"><strong>' + esc(poType) + '</strong></td>' +
                '<td data-label="Status"><span class="poc-rpt-status">' + esc(rowStatus) + '</span></td>' +
                '<td data-label="E-Sign / Approve"><span class="' + wfClass + '" title="' + esc(
                    [esignStatus && ('E-Sign: ' + esignStatus), approveStatus && ('Approve: ' + approveStatus), validateStatus && ('Validate: ' + validateStatus)]
                        .filter(Boolean).join(' | ') || workflow
                ) + '">' + esc(workflow) + '</span></td>' +
                '<td data-label="Date &amp; Time">' + esc(when) + '</td>' +
                '<td class="poc-rpt-remarks" data-label="Note" title="' + esc(remarks) + '">' + esc(remarks) + '</td>' +
                '<td class="poc-rpt-actions" data-label="Actions">' +
                    '<div class="poc-rpt-act-group" role="group" aria-label="Actions">' +
                        '<button type="button" class="poc-inbox-btn is-icon is-view" data-open-po="' + esc(po) + '" title="Open Exiting view in new tab" aria-label="Open Exiting view in new tab">' +
                            '<span class="material-icons-round">visibility</span>' +
                        '</button>' +
                        '<a class="poc-inbox-btn is-icon is-pdf" href="' + pdfHref + '" data-open-pdf="' + esc(po) + '" target="_blank" rel="noopener" title="PDF" aria-label="PDF">' +
                            '<span class="material-icons-round">picture_as_pdf</span>' +
                        '</a>' +
                        '<button type="button" class="poc-inbox-btn is-icon is-sent" data-open-sent="' + esc(po) + '" title="Send" aria-label="Send">' +
                            '<span class="material-icons-round">send</span>' +
                        '</button>' +
                        (canEsign
                            ? ('<button type="button" class="poc-inbox-btn is-icon is-esign" data-open-esign="' + esc(po) + '" title="E-Sign" aria-label="E-Sign">' +
                                '<span class="material-icons-round">draw</span>' +
                            '</button>')
                            : '') +
                    '</div>' +
                '</td>' +
            '</tr>';
        }).join('');

        mailboxList.innerHTML =
            '<div class="poc-mailbox-table-wrap is-rpt">' +
                '<table class="poc-mailbox-table is-rpt rpt-table" role="table" aria-label="' + (isRecv ? 'Received PO list' : 'Sent PO list') + '">' +
                    '<thead>' +
                        '<tr class="rpt-header-row">' +
                            '<th scope="col">S.No</th>' +
                            '<th scope="col">Purchase Order</th>' +
                            '<th scope="col">' + peerLabel + '</th>' +
                            '<th scope="col">PO Type</th>' +
                            '<th scope="col">Status</th>' +
                            '<th scope="col">E-Sign / Approve</th>' +
                            '<th scope="col">Date &amp; Time</th>' +
                            '<th scope="col">Note</th>' +
                            '<th scope="col">Actions</th>' +
                        '</tr>' +
                    '</thead>' +
                    '<tbody>' + bodyHtml + '</tbody>' +
                '</table>' +
            '</div>';
        bindFlowCardActions(mailboxList);
    }

    async function loadBox(kind, force) {
        var isRecv = kind === 'received';
        if (!mailboxList || !sentBoxUrl) return;
        syncMailboxChrome(kind);
        if (boxLoaded[kind] && !force) {
            renderBoxList(kind);
            return;
        }
        mailboxList.innerHTML = '<div class="poc-aside-empty">' + (isRecv ? 'Loading inbox...' : 'Loading sent POs...') + '</div>';
        if (mailboxCount) mailboxCount.textContent = '...';
        try {
            var params = new URLSearchParams({
                box: kind,
                limit: '150',
                _: String(Date.now())
            });
            var res = await fetch(sentBoxUrl + '?' + params.toString(), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store'
            });
            var json = await res.json();
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || ('HTTP ' + res.status));
            }
            var rows = Array.isArray(json && json.data && json.data.rows) ? json.data.rows : [];
            if (isRecv) receivedRows = rows;
            else sentRows = rows;
            boxLoaded[kind] = true;
            renderBoxList(kind);
        } catch (err) {
            if (isRecv) receivedRows = [];
            else sentRows = [];
            boxLoaded[kind] = false;
            if (mailboxCount) mailboxCount.textContent = 'Error';
            mailboxList.innerHTML = '<div class="poc-aside-empty is-error">' +
                esc((err && err.message) || 'Could not load list') +
                '</div>';
        }
    }

    function filteredApproved() {
        var q = String(approvedSearch && approvedSearch.value || '').trim().toLowerCase();
        if (!q) return approvedRows;
        return approvedRows.filter(function (r) {
            var digits = q.replace(/\D/g, '');
            var poMatch = digits !== '' && String(r.purchase_order || '').replace(/\D/g, '').indexOf(digits) >= 0;
            var userMatch = String(r.username || '').toLowerCase().indexOf(q) >= 0;
            var remarksMatch = String(r.remarks || r.error_message || r.status || '').toLowerCase().indexOf(q) >= 0;
            return poMatch || userMatch || remarksMatch;
        });
    }

    function renderApproved() {
        if (!approvedList) return;
        // Only successful Approved rows (e-sign / approve mapped to Approved)
        approvedRows = (approvedRows || []).filter(function (r) {
            return r.success !== false && r.success !== 0 && r.success !== '0'
                && !/fail/i.test(String(r.status || ''));
        });
        var list = filteredApproved();
        if (approvedCount) {
            approvedCount.textContent = list.length
                ? ('Showing ' + list.length + ' of ' + approvedRows.length + ' lines')
                : (approvedRows.length ? 'Showing 0 of ' + approvedRows.length + ' lines' : 'Showing 0 of 0 lines');
        }
        var pillOk = document.getElementById('pocApprovedPillOkText');
        if (pillOk) pillOk.textContent = approvedRows.length + ' approved';
        updateTabBadges();

        if (!approvedRows.length) {
            approvedList.innerHTML = '<div class="poc-empty-state">' +
                '<div class="poc-empty-ico is-approved"><span class="material-icons-round">verified</span></div>' +
                '<h3>No approved PO history yet</h3>' +
                '<p>Only purchase orders with Approved status appear here.</p>' +
                '</div>';
            return;
        }
        if (!list.length) {
            approvedList.innerHTML = '<div class="poc-empty-state">' +
                '<div class="poc-empty-ico"><span class="material-icons-round">search_off</span></div>' +
                '<h3>No matching approved purchase orders</h3>' +
                '<p>Try adjusting your search criteria above.</p>' +
                '</div>';
            return;
        }

        var bodyHtml = list.map(function (r, i) {
            var po = String(r.purchase_order || '').replace(/\D/g, '');
            var when = formatApprovedWhen(r.created_at);
            var user = String(r.username || 'admin');
            var rowStatus = 'Approved';
            var remarks = 'Approved';
            var statusClass = 'poc-rpt-status is-ok';
            var pdfHref = esc(pdfUrlFor(po));
            return '<tr class="poc-mailbox-row is-approved" data-po="' + esc(po) + '" tabindex="0">' +
                '<td class="sno" data-label="S.No">' + (i + 1) + '</td>' +
                '<td data-label="Purchase Order"><a class="poc-rpt-link" href="javascript:void(0)" data-open-po="' + esc(po) + '">' + esc(po) + '</a></td>' +
                '<td data-label="Approved By">' + esc(user) + '</td>' +
                '<td data-label="Status"><span class="' + statusClass + '">' + esc(rowStatus) + '</span></td>' +
                '<td data-label="Date &amp; Time">' + esc(when) + '</td>' +
                '<td class="poc-rpt-remarks" data-label="Note" title="' + esc(remarks) + '">' + esc(remarks) + '</td>' +
                '<td class="poc-rpt-actions" data-label="Actions">' +
                    '<div class="poc-rpt-act-group" role="group" aria-label="Actions">' +
                        '<button type="button" class="poc-approved-act is-open" data-open-po="' + esc(po) + '" title="Open Exiting view in new tab">' +
                            '<span class="material-icons-round" aria-hidden="true">visibility</span>' +
                            '<span>Open</span>' +
                        '</button>' +
                        '<a class="poc-approved-act is-pdf" href="' + pdfHref + '" data-open-pdf="' + esc(po) + '" target="_blank" rel="noopener" title="View PO PDF">' +
                            '<span class="material-icons-round" aria-hidden="true">picture_as_pdf</span>' +
                            '<span>View PDF</span>' +
                        '</a>' +
                    '</div>' +
                '</td>' +
            '</tr>';
        }).join('');

        approvedList.innerHTML =
            '<div class="poc-mailbox-table-wrap is-rpt">' +
                '<table class="poc-mailbox-table is-rpt rpt-table" role="table" aria-label="Approved PO list">' +
                    '<thead>' +
                        '<tr class="rpt-header-row">' +
                            '<th scope="col">S.No</th>' +
                            '<th scope="col">Purchase Order</th>' +
                            '<th scope="col">Approved By</th>' +
                            '<th scope="col">Status</th>' +
                            '<th scope="col">Date &amp; Time</th>' +
                            '<th scope="col">Note</th>' +
                            '<th scope="col">Actions</th>' +
                        '</tr>' +
                    '</thead>' +
                    '<tbody>' + bodyHtml + '</tbody>' +
                '</table>' +
            '</div>';
        bindFlowCardActions(approvedList);
    }

    async function loadApproved(force) {
        if (!approvedList || !passLogUrl) return;
        if (approvedLoaded && !force) {
            renderApproved();
            return;
        }
        approvedList.innerHTML = '<div class="poc-aside-empty">Loading approved POs...</div>';
        if (approvedCount) approvedCount.textContent = '...';
        var pillLoading = document.getElementById('pocApprovedPillOkText');
        if (pillLoading) pillLoading.textContent = '...';
        try {
            var params = new URLSearchParams({
                limit: '150',
                success: '1',
                approved_only: '1',
                _: String(Date.now())
            });
            var res = await fetch(passLogUrl + '?' + params.toString(), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store'
            });
            var json = await res.json();
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || ('HTTP ' + res.status));
            }
            approvedRows = Array.isArray(json && json.data && json.data.rows) ? json.data.rows : [];
            approvedLoaded = true;
            renderApproved();
        } catch (err) {
            approvedRows = [];
            approvedLoaded = false;
            if (approvedCount) approvedCount.textContent = 'Error';
            approvedList.innerHTML = '<div class="poc-aside-empty is-error">' +
                esc((err && err.message) || 'Could not load approved POs') +
                '</div>';
        }
    }

    /* ========== PO Flow - Approver + Daily Report + Mapping Required (brand) ========== */
    var wfApprovers = [];
    var wfDailyReporters = [];
    var wfSelectedApprovers = [];
    var wfSelectedDaily = [];
    /** @type {Object.<string, Array<{id:*,username:string,email:string,is_external?:boolean}>>} */
    var wfMappingByBrand = {};
    var wfMappingBrand = '';
    var wfSelectedMapping = [];
    var wfSearchTimers = { approver: null, daily_report: null, mapping_required: null };
    var wfConfigLoaded = false;

    function wfEl(id) { return document.getElementById(id); }

    function wfMsg(text, isErr) {
        var el = wfEl('pocWorkflowMsg');
        if (!el) return;
        if (!text) {
            el.hidden = true;
            el.textContent = '';
            return;
        }
        el.hidden = false;
        el.textContent = text;
        el.classList.toggle('is-err', !!isErr);
    }

    function wfStatusClass(status) {
        var s = String(status || '');
        if (/fail|reject/i.test(s)) return 'is-fail';
        if (/approved|signed|configured/i.test(s)) return 'is-ok';
        if (/pending|e-sign|viewed|email/i.test(s)) return 'is-warn';
        return 'is-info';
    }

    function wfIsValidEmail(v) {
        var s = String(v || '').trim();
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
    }

    function wfIsExternalUser(u) {
        if (!u) return false;
        if (u.is_external) return true;
        var id = u.id != null ? u.id : u.user_id;
        var email = String(u.email || '').trim().toLowerCase();
        var username = String(u.username || '').trim().toLowerCase();
        return (id == null || id === '') && wfIsValidEmail(email) && (username === '' || username === email);
    }

    function wfUserKey(u) {
        if (!u) return '';
        var email = String(u.email || '').trim().toLowerCase();
        if (wfIsExternalUser(u) && email) return email;
        if (email && wfIsValidEmail(email) && (u.id == null || u.id === '') && (u.user_id == null || u.user_id === '')) {
            return email;
        }
        return String(u.username || u.id || email || '').trim().toLowerCase();
    }

    function wfUserLabel(u) {
        if (!u) return '';
        if (wfIsExternalUser(u)) return String(u.email || u.username || '').trim();
        return String(u.username || u.email || '').trim();
    }

    function wfRoleMeta(role) {
        if (role === 'daily_report') {
            return {
                chips: 'pocWfDailyChips',
                status: 'pocWfDailyStatus',
                count: 'pocWfDailyCount',
                search: 'pocWfDailySearch',
                suggest: 'pocWfDailySuggest',
                selected: function () { return wfSelectedDaily; },
                setSelected: function (list) { wfSelectedDaily = list; },
                rows: function () { return wfDailyReporters; }
            };
        }
        if (role === 'mapping_required') {
            return {
                chips: 'pocWfMappingChips',
                status: 'pocWfMappingStatus',
                count: 'pocWfMappingCount',
                search: 'pocWfMappingSearch',
                suggest: 'pocWfMappingSuggest',
                selected: function () { return wfSelectedMapping; },
                setSelected: function (list) { wfSelectedMapping = list; },
                rows: function () { return wfSelectedMapping; }
            };
        }
        return {
            chips: 'pocWfApproverChips',
            status: 'pocWfApproverStatus',
            count: 'pocWfApproverCount',
            search: 'pocWfApproverSearch',
            suggest: 'pocWfApproverSuggest',
            selected: function () { return wfSelectedApprovers; },
            setSelected: function (list) { wfSelectedApprovers = list; },
            rows: function () { return wfApprovers; }
        };
    }

    function wfPersistCurrentMappingBrand() {
        var brand = String(wfMappingBrand || '').trim().toUpperCase();
        if (!brand) return;
        if (wfSelectedMapping.length) {
            wfMappingByBrand[brand] = wfSelectedMapping.slice();
        } else {
            delete wfMappingByBrand[brand];
        }
    }

    function wfLoadMappingBrand(brand) {
        wfPersistCurrentMappingBrand();
        wfMappingBrand = String(brand || '').trim().toUpperCase();
        var list = wfMappingBrand && Array.isArray(wfMappingByBrand[wfMappingBrand])
            ? wfMappingByBrand[wfMappingBrand]
            : [];
        wfSelectedMapping = list.map(function (u) {
            return {
                id: u.id != null ? u.id : u.user_id,
                username: u.username,
                email: u.email,
                is_external: !!u.is_external || wfIsExternalUser(u)
            };
        });
        var search = wfEl('pocWfMappingSearch');
        if (search) search.disabled = !wfMappingBrand || !canWorkflow;
        renderWfChips('mapping_required');
        renderWfMappingStatus();
    }

    function renderWfMappingStatus() {
        var el = wfEl('pocWfMappingStatus');
        var countEl = wfEl('pocWfMappingCount');
        if (countEl) countEl.textContent = String(Object.keys(wfMappingByBrand).length);
        if (!el) return;
        var brands = Object.keys(wfMappingByBrand).sort();
        if (!brands.length) {
            el.innerHTML = '<li><span class="pcw-wf-user" style="color:#94a3b8;font-weight:600;">No brand Mapping Required recipients configured</span></li>';
            return;
        }
        el.innerHTML = brands.map(function (brand) {
            var users = wfMappingByBrand[brand] || [];
            var names = users.map(function (u) { return wfUserLabel(u) || u.email || '-'; }).join(', ');
            var active = brand === wfMappingBrand ? ' is-active-brand' : '';
            return '<li class="pcw-wf-map-row' + active + '" data-map-brand="' + esc(brand) + '">'
                + '<span class="pcw-wf-user"><strong>' + esc(brand) + '</strong>'
                + ' <small style="color:#94a3b8;font-weight:600;">' + users.length + ' recipient'
                + (users.length === 1 ? '' : 's') + '</small><br>'
                + '<span style="font-weight:600;color:#475569;">' + esc(names || '—') + '</span></span>'
                + '<span class="pcw-wf-st is-warn">Mapping Required</span></li>';
        }).join('');
    }

    function renderWfChips(role) {
        var meta = wfRoleMeta(role);
        var wrap = wfEl(meta.chips);
        var list = meta.selected();
        if (!wrap) return;
        if (!list.length) {
            var emptyHint = 'No users selected';
            if (role === 'daily_report') emptyHint = 'No recipients selected';
            if (role === 'mapping_required') {
                emptyHint = wfMappingBrand
                    ? ('No recipients for brand ' + wfMappingBrand)
                    : 'Select a brand, then add recipients';
            }
            wrap.innerHTML = '<span style="font-size:11px;color:#94a3b8;font-weight:600;">'
                + emptyHint
                + '</span>';
            return;
        }
        wrap.innerHTML = list.map(function (u) {
            var name = esc(wfUserLabel(u));
            var key = esc(wfUserKey(u));
            var ext = wfIsExternalUser(u);
            return '<span class="pcw-wf-chip' + (ext ? ' is-external' : '') + '" data-user="' + key + '" title="'
                + esc(ext ? ('External: ' + (u.email || '')) : (u.email || u.username || '')) + '">'
                + (ext ? '<span class="material-icons-round pcw-wf-chip-ico" aria-hidden="true">mail</span>' : '')
                + name
                + '<button type="button" data-wf-remove="' + key + '" data-wf-role="' + role + '" title="Remove" aria-label="Remove">'
                + '<span class="material-icons-round">close</span></button></span>';
        }).join('');
    }

    function renderWfStatusLists() {
        var paint = function (role) {
            var meta = wfRoleMeta(role);
            var el = wfEl(meta.status);
            var rows = meta.rows();
            if (!el) return;
            if (!rows.length) {
                el.innerHTML = '<li><span class="pcw-wf-user" style="color:#94a3b8;font-weight:600;">'
                    + (role === 'daily_report' ? 'No recipients configured' : 'No users configured')
                    + '</span></li>';
            } else {
                el.innerHTML = rows.map(function (r) {
                    var st = esc(r.status || 'Configured');
                    var label = wfUserLabel(r) || r.username || r.email || '-';
                    var sub = wfIsExternalUser(r) && r.email && r.username && String(r.username).toLowerCase() !== String(r.email).toLowerCase()
                        ? ' <small style="color:#94a3b8;font-weight:600;">' + esc(r.email) + '</small>'
                        : (wfIsExternalUser(r) ? ' <small style="color:#94a3b8;font-weight:600;">external</small>' : '');
                    return '<li><span class="pcw-wf-user">' + esc(label) + sub + '</span>'
                        + '<span class="pcw-wf-st ' + wfStatusClass(st) + '">' + st + '</span></li>';
                }).join('');
            }
            if (wfEl(meta.count)) {
                wfEl(meta.count).textContent = String(meta.selected().length || rows.length);
            }
        };
        paint('approver');
        paint('daily_report');
    }

    function applyWorkflowData(data) {
        data = data || {};
        wfApprovers = Array.isArray(data.approvers) ? data.approvers : [];
        wfDailyReporters = Array.isArray(data.daily_reporters) ? data.daily_reporters : [];
        wfSelectedApprovers = wfApprovers.map(function (r) {
            return { id: r.user_id, username: r.username, email: r.email, is_external: !!r.is_external };
        });
        wfSelectedDaily = wfDailyReporters.map(function (r) {
            return {
                id: r.user_id,
                username: r.username,
                email: r.email,
                is_external: !!r.is_external || wfIsExternalUser(r)
            };
        });
        var mapRaw = data.mapping_required_by_brand && typeof data.mapping_required_by_brand === 'object'
            ? data.mapping_required_by_brand
            : {};
        wfMappingByBrand = {};
        Object.keys(mapRaw).forEach(function (brand) {
            var code = String(brand || '').trim().toUpperCase();
            if (!code || !Array.isArray(mapRaw[brand])) return;
            wfMappingByBrand[code] = mapRaw[brand].map(function (r) {
                return {
                    id: r.user_id != null ? r.user_id : r.id,
                    username: r.username,
                    email: r.email,
                    is_external: !!r.is_external || wfIsExternalUser(r)
                };
            });
        });
        var brandSel = wfEl('pocWfMappingBrand');
        var keepBrand = wfMappingBrand && wfMappingByBrand[wfMappingBrand]
            ? wfMappingBrand
            : (brandSel && brandSel.value ? String(brandSel.value).toUpperCase() : '');
        if (brandSel && keepBrand && !brandSel.value) brandSel.value = keepBrand;
        wfLoadMappingBrand(keepBrand || (brandSel ? brandSel.value : ''));
        renderWfChips('approver');
        renderWfChips('daily_report');
        renderWfStatusLists();
        renderWfMappingStatus();
    }

    async function loadGlobalWorkflowConfig(force) {
        if (wfConfigLoaded && !force) {
            renderWfChips('approver');
            renderWfChips('daily_report');
            renderWfChips('mapping_required');
            renderWfStatusLists();
            renderWfMappingStatus();
            return;
        }
        if (!workflowUrl) {
            wfMsg('Workflow API is not configured.', true);
            return;
        }
        wfMsg('Loading configuration...');
        try {
            var res = await fetch(workflowUrl + '?_=' + Date.now(), {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store'
            });
            var json = await res.json().catch(function () { return {}; });
            if (!res.ok || json.success === false) {
                throw new Error(json.message || json.error || ('HTTP ' + res.status));
            }
            applyWorkflowData(json.data || {});
            wfConfigLoaded = true;
            wfMsg('');
        } catch (err) {
            applyWorkflowData({});
            wfConfigLoaded = false;
            wfMsg(String((err && err.message) || 'Could not load workflow configuration'), true);
        }
    }

    function wfExternalSuggestHtml(email, role) {
        var em = esc(email);
        return '<button type="button" role="option" class="is-external-email" data-wf-add="' + em + '" data-wf-role="' + role + '"'
            + ' data-id="" data-email="' + em + '" data-username="' + em + '" data-external="1">'
            + '<strong>Add external email</strong><span>' + em + '</span></button>';
    }

    async function searchWfUsers(q, role) {
        var meta = wfRoleMeta(role);
        var suggest = wfEl(meta.suggest);
        if (!suggest) return;
        var query = String(q || '').trim();
        var selectedKeys = {};
        meta.selected().forEach(function (u) { selectedKeys[wfUserKey(u)] = true; });
        var allowExternal = role === 'daily_report' || role === 'mapping_required';
        var externalEmail = allowExternal && wfIsValidEmail(query) ? query.toLowerCase() : '';
        var externalAlready = externalEmail && !!selectedKeys[externalEmail];

        if (role === 'mapping_required' && !wfMappingBrand) {
            suggest.innerHTML = '<div class="pcw-wf-suggest-empty">Select a brand first</div>';
            suggest.hidden = false;
            return;
        }

        if (!usersUrl) {
            if (externalEmail && !externalAlready) {
                suggest.innerHTML = wfExternalSuggestHtml(externalEmail, role);
                suggest.hidden = false;
            } else {
                suggest.hidden = true;
            }
            return;
        }
        try {
            var res = await fetch(usersUrl + '?q=' + encodeURIComponent(query) + '&limit=20', {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin'
            });
            var json = await res.json().catch(function () { return {}; });
            var users = Array.isArray(json && json.data && json.data.users) ? json.data.users : [];
            var filtered = users.filter(function (u) {
                return !selectedKeys[wfUserKey(u)] && !(u.email && selectedKeys[String(u.email).trim().toLowerCase()]);
            });
            var html = '';
            if (externalEmail && !externalAlready) {
                html += wfExternalSuggestHtml(externalEmail, role);
            }
            html += filtered.map(function (u) {
                var uname = esc(u.username || '');
                var email = esc(u.email || '');
                var id = esc(u.id != null ? u.id : '');
                return '<button type="button" role="option" data-wf-add="' + uname + '" data-wf-role="' + role + '"'
                    + ' data-id="' + id + '" data-email="' + email + '" data-username="' + uname + '">'
                    + '<strong>' + uname + '</strong><span>' + (email || 'no email') + '</span></button>';
            }).join('');
            if (!html) {
                suggest.innerHTML = allowExternal
                    ? '<button type="button" disabled>No users found - type a full email to add externally</button>'
                    : '<button type="button" disabled>No users found</button>';
                suggest.hidden = false;
                return;
            }
            suggest.innerHTML = html;
            suggest.hidden = false;
        } catch (_) {
            if (externalEmail && !externalAlready) {
                suggest.innerHTML = wfExternalSuggestHtml(externalEmail, role);
                suggest.hidden = false;
            } else {
                suggest.hidden = true;
            }
        }
    }

    function addWfUser(role, user) {
        var meta = wfRoleMeta(role);
        if (role === 'mapping_required' && !wfMappingBrand) {
            wfMsg('Select a brand before adding Mapping Required recipients.', true);
            return;
        }
        var list = meta.selected().slice();
        var email = String(user.email || '').trim();
        var username = String(user.username || '').trim();
        var allowExt = role === 'daily_report' || role === 'mapping_required';
        var isExternal = !!(user.is_external || user.external || (allowExt && !user.id && !user.user_id && wfIsValidEmail(email)));
        if (isExternal) {
            if (!wfIsValidEmail(email)) return;
            email = email.toLowerCase();
            username = email;
        }
        var payload = {
            id: null,
            username: username,
            email: email,
            is_external: isExternal
        };
        if (!isExternal) {
            var rawId = user.id != null ? user.id : (user.user_id != null ? user.user_id : null);
            payload.id = (rawId != null && String(rawId).match(/^\d+$/)) ? parseInt(String(rawId), 10) : null;
            payload.username = username;
            payload.email = email;
            payload.is_external = false;
        }
        var key = wfUserKey(payload);
        if (!key) return;
        if (list.some(function (u) { return wfUserKey(u) === key; })) return;
        list.push(payload);
        meta.setSelected(list);
        if (role === 'mapping_required') {
            wfPersistCurrentMappingBrand();
            renderWfChips(role);
            renderWfMappingStatus();
            return;
        }
        renderWfChips(role);
        renderWfStatusLists();
    }

    function removeWfUser(role, key) {
        var meta = wfRoleMeta(role);
        var k = String(key || '').toLowerCase();
        meta.setSelected(meta.selected().filter(function (u) { return wfUserKey(u) !== k; }));
        if (role === 'mapping_required') {
            wfPersistCurrentMappingBrand();
            renderWfChips(role);
            renderWfMappingStatus();
            return;
        }
        renderWfChips(role);
        renderWfStatusLists();
    }

    function setWfBtnLoading(btn, on, labelIdle) {
        if (!btn) return;
        btn.classList.toggle('is-loading', !!on);
        btn.disabled = !!on;
        var label = btn.querySelector('.pcw-wf-label');
        if (label && on) label.textContent = 'Working...';
        if (label && !on && labelIdle) label.textContent = labelIdle;
    }

    /** Save Approver + Daily Report config - emails fire later when a PO enters the flow. */
    async function saveWorkflowConfiguration() {
        if (!canWorkflow) {
            wfMsg('You do not have Workflow page access for PO Costing.', true);
            return;
        }
        var btn = wfEl('pocWfSaveFlowBtn');
        setWfBtnLoading(btn, true, 'Save Workflow Configuration');
        wfMsg('');
        try {
            wfPersistCurrentMappingBrand();
            var saveRes = await fetch(workflowSaveUrl || 'purchase-order/workflow/save', {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    viewers: [],
                    approvers: wfSelectedApprovers,
                    daily_reporters: wfSelectedDaily,
                    mapping_required_by_brand: wfMappingByBrand
                })
            });
            var saveJson = await saveRes.json().catch(function () { return {}; });
            if (!saveRes.ok || saveJson.success === false) {
                throw new Error(saveJson.message || saveJson.error || 'Could not save configuration');
            }
            applyWorkflowData(saveJson.data || {});
            wfConfigLoaded = true;
            wfMsg(String(saveJson.message || 'Workflow configuration saved'));
        } catch (err) {
            wfMsg(String((err && err.message) || 'Save failed'), true);
        } finally {
            setWfBtnLoading(btn, false, 'Save Workflow Configuration');
        }
    }

    function bindWorkflowPageUi() {
        if (!wfEl('pocWorkflowPanel')) return;

        var bindSearch = function (role) {
            var meta = wfRoleMeta(role);
            var input = wfEl(meta.search);
            var suggest = wfEl(meta.suggest);
            if (!input) return;
            input.addEventListener('input', function () {
                clearTimeout(wfSearchTimers[role]);
                wfSearchTimers[role] = setTimeout(function () {
                    void searchWfUsers(input.value, role);
                }, 180);
            });
            input.addEventListener('focus', function () { void searchWfUsers(input.value, role); });
            input.addEventListener('blur', function () {
                setTimeout(function () { if (suggest) suggest.hidden = true; }, 180);
            });
            input.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                var q = String(input.value || '').trim();
                if ((role === 'daily_report' || role === 'mapping_required') && wfIsValidEmail(q)) {
                    addWfUser(role, { id: null, username: q.toLowerCase(), email: q.toLowerCase(), is_external: true });
                    input.value = '';
                    if (suggest) suggest.hidden = true;
                    return;
                }
                var first = suggest && !suggest.hidden ? suggest.querySelector('[data-wf-add]:not([disabled])') : null;
                if (first) {
                    addWfUser(role, {
                        id: first.getAttribute('data-id'),
                        username: first.getAttribute('data-username'),
                        email: first.getAttribute('data-email'),
                        is_external: first.getAttribute('data-external') === '1'
                    });
                    input.value = '';
                    if (suggest) suggest.hidden = true;
                }
            });
            if (suggest) {
                suggest.addEventListener('mousedown', function (e) {
                    var btn = e.target.closest('[data-wf-add]');
                    if (!btn || btn.disabled) return;
                    e.preventDefault();
                    addWfUser(role, {
                        id: btn.getAttribute('data-id'),
                        username: btn.getAttribute('data-username'),
                        email: btn.getAttribute('data-email'),
                        is_external: btn.getAttribute('data-external') === '1'
                    });
                    input.value = '';
                    suggest.hidden = true;
                });
            }
        };
        bindSearch('approver');
        bindSearch('daily_report');
        bindSearch('mapping_required');

        ['pocWfApproverChips', 'pocWfDailyChips', 'pocWfMappingChips'].forEach(function (id) {
            var el = wfEl(id);
            if (!el) return;
            el.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-wf-remove]');
                if (!btn) return;
                removeWfUser(btn.getAttribute('data-wf-role') || 'approver', btn.getAttribute('data-wf-remove'));
            });
        });

        var brandSel = wfEl('pocWfMappingBrand');
        if (brandSel) {
            brandSel.addEventListener('change', function () {
                wfLoadMappingBrand(brandSel.value || '');
            });
        }
        var mapStatus = wfEl('pocWfMappingStatus');
        if (mapStatus) {
            mapStatus.addEventListener('click', function (e) {
                var row = e.target.closest('[data-map-brand]');
                if (!row) return;
                var code = row.getAttribute('data-map-brand') || '';
                if (brandSel) brandSel.value = code;
                wfLoadMappingBrand(code);
            });
        }

        var saveFlowBtn = wfEl('pocWfSaveFlowBtn');
        if (saveFlowBtn) saveFlowBtn.addEventListener('click', function () { void saveWorkflowConfiguration(); });

        if (!canWorkflow) {
            ['pocWfApproverSearch', 'pocWfDailySearch', 'pocWfMappingSearch', 'pocWfMappingBrand', 'pocWfSaveFlowBtn'].forEach(function (id) {
                var el = wfEl(id);
                if (el) el.disabled = true;
            });
        }

        renderWfChips('approver');
        renderWfChips('daily_report');
        renderWfChips('mapping_required');
        renderWfStatusLists();
        renderWfMappingStatus();
    }

    function showPanel(name) {
        var key = String(name || firstAllowedPanel());
        if (key === 'flow') key = 'workflow';
        if (key === 'dashboard' || key === 'search') {
            key = firstAllowedPanel();
        }
        if (['received', 'sent', 'mailbox', 'workflow', 'approved', 'related', 'valuation'].indexOf(key) < 0) {
            key = firstAllowedPanel();
        }
        if (!canOpenPanel(key)) {
            key = firstAllowedPanel();
        }

        var panelKey = key;
        if (key === 'received' || key === 'sent' || key === 'mailbox') panelKey = 'mailbox';

        panels.forEach(function (p) {
            var on = p.getAttribute('data-panel') === panelKey;
            p.classList.toggle('is-active', on);
            p.hidden = !on;
        });
        navBtns.forEach(function (b) {
            var p = b.getAttribute('data-poc-panel');
            var active = (panelKey === 'mailbox')
                ? (p === (key === 'sent' ? 'sent' : 'received') || (key === 'mailbox' && p === 'received'))
                : (p === key);
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        if (window.pocSearchPo && typeof window.pocSearchPo.close === 'function' && key !== 'search') {
            window.pocSearchPo.close();
        }
        if (window.pocValuationReport && typeof window.pocValuationReport.close === 'function' && key !== 'valuation') {
            window.pocValuationReport.close();
        }

        if (key === 'related') {
            page.classList.toggle('is-lookup', false);
            page.classList.toggle('is-workflow', true);
            page.classList.add('is-related-po', 'is-related-results');
            page.classList.remove('is-related-lookup', 'is-costing-bulk', 'is-released-po', 'is-released-lookup', 'is-search-po', 'is-valuation-report', 'is-approved-po');
            if (findHeaderFilters) findHeaderFilters.hidden = true;
            var relatedTitle = document.getElementById('pocPageTitle');
            if (relatedTitle) relatedTitle.innerHTML = '<strong>Draft PO</strong>';
            try { if (window.rptLoader) window.rptLoader.hide(true); } catch (_) {}
            if (window.pocRelatedPo && typeof window.pocRelatedPo.open === 'function') {
                window.pocRelatedPo.open();
            }
        } else if (key === 'search') {
            // Search PO page removed
            return showPanel(firstAllowedPanel());
        } else if (key === 'valuation') {
            if (window.pocRelatedPo && typeof window.pocRelatedPo.close === 'function') {
                window.pocRelatedPo.close();
            }
            page.classList.remove('is-related-po', 'is-related-results', 'is-related-lookup', 'is-costing-bulk', 'is-released-po', 'is-released-lookup', 'is-search-po', 'is-lookup', 'is-approved-po');
            page.classList.add('is-workflow', 'is-valuation-report');
            if (findHeaderFilters) findHeaderFilters.hidden = true;
            try { if (window.rptLoader) window.rptLoader.hide(true); } catch (_) {}
            if (window.pocValuationReport && typeof window.pocValuationReport.open === 'function') {
                window.pocValuationReport.open();
            }
        } else if (key === 'dashboard') {
            // Released Po page removed
            return showPanel(firstAllowedPanel());
        } else if (key === 'approved') {
            if (window.pocRelatedPo && typeof window.pocRelatedPo.close === 'function') {
                window.pocRelatedPo.close();
            }
            page.classList.remove('is-related-po', 'is-related-results', 'is-related-lookup', 'is-lookup', 'is-costing-bulk', 'is-released-po', 'is-released-lookup', 'is-search-po', 'is-valuation-report');
            page.classList.add('is-workflow', 'is-approved-po');
            if (findHeaderFilters) findHeaderFilters.hidden = true;
            var approvedTitle = document.getElementById('pocPageTitle');
            if (approvedTitle) approvedTitle.innerHTML = '<strong>Approved PO</strong>';
        } else {
            if (window.pocRelatedPo && typeof window.pocRelatedPo.close === 'function') {
                window.pocRelatedPo.close();
            }
            page.classList.remove('is-related-po', 'is-related-results', 'is-related-lookup', 'is-lookup', 'is-costing-bulk', 'is-released-po', 'is-released-lookup', 'is-search-po', 'is-valuation-report', 'is-approved-po');
            page.classList.toggle('is-workflow', true);
            if (findHeaderFilters) findHeaderFilters.hidden = true;
            var otherTitle = document.getElementById('pocPageTitle');
            if (otherTitle && key === 'workflow') otherTitle.innerHTML = '<strong>Workflow</strong>';
            else if (otherTitle && (key === 'received' || key === 'mailbox')) otherTitle.innerHTML = '<strong>Receive PO</strong>';
            else if (otherTitle && key === 'sent') otherTitle.innerHTML = '<strong>Sent PO</strong>';
        }

        if (panelKey === 'mailbox') {
            var tab = (key === 'sent') ? 'sent' : 'received';
            if (key === 'mailbox') tab = mailboxTab || 'received';
            if (tab === 'sent' && !asideAccess.sent) tab = 'received';
            if (tab === 'received' && !asideAccess.received && asideAccess.sent) tab = 'sent';
            loadBox(tab, false);
        }
        if (key === 'workflow') {
            void loadGlobalWorkflowConfig(false);
        }
        if (key === 'approved') {
            loadApproved(true);
        }

        try {
            var u = new URL(window.location.href);
            if (key === 'dashboard') u.searchParams.delete('panel');
            else u.searchParams.set('panel', key === 'mailbox' ? mailboxTab : key);
            window.history.replaceState(null, '', u.toString());
        } catch (_) {}
    }

    navBtns.forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            // Keep in-page panel switch; href is fallback if JS fails / for open-in-new-tab
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1) return;
            e.preventDefault();
            // Capture-phase loader.js may have opened the spinner for <a href> - force close
            try { if (window.rptLoader) window.rptLoader.hide(true); } catch (_) {}
            showPanel(btn.getAttribute('data-poc-panel'));
        });
    });

    if (mailboxRefresh) {
        mailboxRefresh.addEventListener('click', function () {
            boxLoaded[mailboxTab] = false;
            loadBox(mailboxTab, true);
        });
    }

    (function bindSentModal() {
        var closeBtn = document.getElementById('pcwSentClose');
        var cancelBtn = document.getElementById('pcwSentCancel');
        var backdrop = document.getElementById('pcwSentBackdrop');
        var searchEl = document.getElementById('pcwSentUserSearch');
        var listEl = document.getElementById('pcwSentUserList');
        var clearBtn = document.getElementById('pcwSentUserClear');
        var submitBtn = document.getElementById('pcwSentSubmit');
        var remarksEl = document.getElementById('pcwSentRemarks');
        if (closeBtn) closeBtn.addEventListener('click', closeSentModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeSentModal);
        if (backdrop) backdrop.addEventListener('click', closeSentModal);
        if (searchEl) {
            searchEl.addEventListener('focus', function () {
                renderSentUserList(searchEl.value || '', true);
            });
            searchEl.addEventListener('input', function () {
                var q = String(searchEl.value || '');
                var selectedName = String((document.getElementById('pcwSentUsername') || {}).value || '');
                if (selectedName && q !== selectedName) {
                    var hiddenId = document.getElementById('pcwSentUser');
                    var hiddenName = document.getElementById('pcwSentUsername');
                    var emailEl = document.getElementById('pcwSentEmail');
                    var clr = document.getElementById('pcwSentUserClear');
                    if (hiddenId) hiddenId.value = '';
                    if (hiddenName) hiddenName.value = '';
                    if (emailEl) emailEl.value = '';
                    if (clr) clr.hidden = true;
                }
                var combo = document.getElementById('pcwSentUserCombo');
                if (combo) combo.classList.remove('is-invalid');
                sentShowError('');
                renderSentUserList(q, true);
            });
            searchEl.addEventListener('keydown', function (e) {
                var list = document.getElementById('pcwSentUserList');
                var options = list ? Array.prototype.slice.call(list.querySelectorAll('.pcw-sent-combo-option')) : [];
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (list && list.hidden) renderSentUserList(searchEl.value || '', true);
                    if (!options.length) return;
                    sentUserActiveIdx = Math.min(options.length - 1, Math.max(0, sentUserActiveIdx + 1));
                    highlightSentUserOption();
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (!options.length) return;
                    sentUserActiveIdx = Math.max(0, sentUserActiveIdx - 1);
                    highlightSentUserOption();
                } else if (e.key === 'Enter') {
                    if (list && !list.hidden && options[sentUserActiveIdx]) {
                        e.preventDefault();
                        pickSentUserFromOption(options[sentUserActiveIdx]);
                    }
                } else if (e.key === 'Escape') {
                    if (list && !list.hidden) {
                        e.preventDefault();
                        closeSentUserList();
                    }
                }
            });
        }
        if (listEl) {
            listEl.addEventListener('mousedown', function (e) {
                var opt = e.target && e.target.closest ? e.target.closest('.pcw-sent-combo-option') : null;
                if (!opt) return;
                e.preventDefault();
                pickSentUserFromOption(opt);
            });
        }
        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                clearSentUserSelection(false);
                closeSentUserList();
                if (searchEl) searchEl.focus();
            });
        }
        document.addEventListener('click', function (e) {
            var combo = document.getElementById('pcwSentUserCombo');
            if (!combo || combo.contains(e.target)) return;
            closeSentUserList();
        });
        if (submitBtn) submitBtn.addEventListener('click', function () { void submitSentMail(); });
        if (remarksEl) {
            remarksEl.addEventListener('input', function () {
                remarksEl.classList.remove('is-invalid');
                sentShowError('');
            });
        }
        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') return;
            var shell = document.getElementById('pcwSentModal');
            if (shell && !shell.hidden) closeSentModal();
        });
        window.pocOpenSentModal = openSentModal;
    })();

    if (approvedSearch) {
        var t = null;
        approvedSearch.addEventListener('input', function () {
            clearTimeout(t);
            t = setTimeout(renderApproved, 120);
        });
    }
    if (approvedRefresh) {
        approvedRefresh.addEventListener('click', function () { loadApproved(true); });
    }
    if (mailboxSearch) {
        var mt = null;
        mailboxSearch.addEventListener('input', function () {
            clearTimeout(mt);
            mt = setTimeout(function () { renderBoxList(mailboxTab); }, 120);
        });
    }

    // Preload counts for badges silently
    function preloadBadges() {
        if (sentBoxUrl) {
            fetch(sentBoxUrl + '?box=received&limit=80', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (j) {
                    if (j && j.data && Array.isArray(j.data.rows)) {
                        receivedRows = j.data.rows;
                        boxLoaded.received = true;
                        updateTabBadges();
                    }
                }).catch(function () {});
            fetch(sentBoxUrl + '?box=sent&limit=80', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (j) {
                    if (j && j.data && Array.isArray(j.data.rows)) {
                        sentRows = j.data.rows;
                        boxLoaded.sent = true;
                        updateTabBadges();
                    }
                }).catch(function () {});
        }
        if (passLogUrl) {
            fetch(passLogUrl + '?limit=80&success=1&approved_only=1', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (j) {
                    if (j && j.data && Array.isArray(j.data.rows)) {
                        approvedRows = j.data.rows;
                        approvedLoaded = true;
                        updateTabBadges();
                    }
                }).catch(function () {});
        }
    }

    var startPanel = firstAllowedPanel();
    try {
        var urlPanel = String(new URL(window.location.href).searchParams.get('panel') || '').trim();
        if (urlPanel === 'flow') urlPanel = 'workflow';
        if (urlPanel === 'search' || urlPanel === 'dashboard') urlPanel = ''; // pages removed
        if (urlPanel && canOpenPanel(urlPanel)) {
            startPanel = urlPanel;
        }
    } catch (_) {}
    bindWorkflowPageUi();
    showPanel(startPanel);
    preloadBadges();
    // Ensure full-page loader is never left stuck after soft panel boot
    try { if (window.rptLoader) window.rptLoader.hide(true); } catch (_) {}

})();
</script>
<?php
    require_once base_path('app/services/TableColumnRegistry.php');
    $pcbPortalUser = function_exists('portal_user') ? portal_user() : null;
    $pcbCurrentUser = trim((string) (
        ($pcbPortalUser['username'] ?? null)
        ?? $_SESSION['username']
        ?? $_SESSION['user_name']
        ?? $_SESSION['name']
        ?? $_SESSION['email']
        ?? ''
    ));
    $pcbCurrentUserEmail = trim((string) (
        ($pcbPortalUser['email'] ?? null)
        ?? $_SESSION['email']
        ?? ''
    ));
?>
<?php if (!empty($canAsideDashboard)): ?>
<script type="application/json" id="poConfig"><?= json_encode([
    'mode'               => 'list',
    'po'                 => '',
    'range'              => ['preset' => 'all', 'from' => '', 'to' => '', 'label' => 'All'],
    'rangeError'         => null,
    'plant'              => '',
    'supplier'           => '',
    'suppliers'          => [],
    'salesOrder'         => '',
    'poType'             => '',
    'matCat'             => 'all',
    'brand'              => '',
    'brands'             => is_array($brands ?? null) ? $brands : [],
    'approvedStatus'     => 'NotApproved',
    'presetDates'        => [],
    'dataUrl'            => url('purchase-order/data'),
    'validateUrl'        => url('purchase-order/validate'),
    'chargesUrl'         => url('purchase-order/charges'),
    'manualMapUrl'       => url('purchase-order/manual-map'),
    'pdfUrl'             => url('purchase-order/pdf'),
    'passPoUrl'          => url('purchase-order/pass'),
    'portalRevertUrl'    => url('purchase-order/portal-revert'),
    'esignSaveUrl'       => url('purchase-order/esign-save'),
    'esignSignatureUrl'  => url('purchase-order/esign-signature'),
    'releaseStatusUrl'   => url('po-costing/related-po/status'),
    'passLogUrl'         => url('purchase-order/pass-log'),
    'sendMailUrl'        => url('purchase-order/send-mail'),
    'workflowUrl'        => url('purchase-order/workflow'),
    'workflowSaveUrl'    => url('purchase-order/workflow/save'),
    'workflowNotifyUrl'  => url('purchase-order/workflow/notify'),
    'workflowDecideUrl'  => url('purchase-order/workflow/decide'),
    'workflowAckUrl'     => url('purchase-order/workflow/ack'),
    'zcostUrl'           => url('zcost'),
    'zcostAppUrl'        => url('zcost'),
    'usersUrl'           => url('purchase-order/users'),
    'validationLogUrl'   => url('purchase-order/validation-log'),
    'pageUrl'            => url('purchase-order'),
    'view'               => 'costing',
    'isCostingView'      => true,
    'isCostingWorkbench' => false,
    'isCostingBulk'      => true,
    'columns'            => [],
    'currentUser'        => $pcbCurrentUser,
    'currentUserEmail'   => $pcbCurrentUserEmail,
    'canPassPo'          => !empty($canPassPo),
    'canSapRevert'       => function_exists('sap_reports_user_can') ? sap_reports_user_can('po-costing', 'sap_revert') : false,
    'canPortalRevert'    => !empty($canPortalRevert),
    'canAssign'          => !empty($canAssign),
    'canValidate'        => !empty($canValidate),
    'canEsign'           => !empty($canEsign),
    'canWorkbench'       => !empty($canWorkbench),
    'canSearchPo'        => !empty($canSearchPoPage),
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?></script>
<?php
    $bulkTableKey = 'purchase_order_costing_bulk_table';
    $bulkTableDef = TableColumnRegistry::get($bulkTableKey);
    $itemTableKey = 'purchase_order_costing_items_table';
    $itemTableDef = TableColumnRegistry::get($itemTableKey);
?>
<script type="application/json" id="pcbTablePrefs"><?= json_encode([
    'tableKey'      => $bulkTableKey,
    'apiUrl'        => url('api/user/table-preferences/' . $bulkTableKey),
    'userId'        => (string) ($_SESSION['user_id'] ?? ''),
    'columns'       => $bulkTableDef['columns'] ?? [],
    'defaultHidden' => $bulkTableDef['defaultHidden'] ?? [],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?></script>
<script type="application/json" id="pcbItemTablePrefs"><?= json_encode([
    'tableKey'      => $itemTableKey,
    'apiUrl'        => url('api/user/table-preferences/' . $itemTableKey),
    'userId'        => (string) ($_SESSION['user_id'] ?? ''),
    'columns'       => $itemTableDef['columns'] ?? [],
    'defaultHidden' => $itemTableDef['defaultHidden'] ?? [],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?></script>
<?php endif; ?>
<script src="<?= e(asset('js/table-columns.js')) ?>?v=<?= filemtime(sap_reports_public_file('js/table-columns.js')) ?: time() ?>"></script>
<script src="<?= e(asset('js/excel-export.js')) ?>?v=<?= filemtime(sap_reports_public_file('js/excel-export.js')) ?: time() ?>"></script>
<?php if (!empty($canAsideDashboard)): ?>
<script src="<?= e(asset('js/po-costing-bulk.js')) ?>?v=<?= filemtime(sap_reports_public_file('js/po-costing-bulk.js')) ?: time() ?>"></script>
<?php endif; ?>
<?php if (!empty($canAsideRelated)): ?>
<?php
    $relatedTableKey = 'purchase_order_related_po_table';
    $relatedTableDef = TableColumnRegistry::get($relatedTableKey) ?? ['columns' => [], 'defaultHidden' => []];
    $relatedPrefCols = $relatedTableDef['columns'] ?? [];
    if (empty($canPortalRevert) && is_array($relatedPrefCols)) {
        $relatedPrefCols = array_values(array_filter(
            $relatedPrefCols,
            static fn($col): bool => (is_array($col) ? (string) ($col['id'] ?? '') : (string) $col) !== 'portal_revert'
        ));
    }
?>
<script type="application/json" id="pocRelatedTablePrefs"><?= json_encode([
    'tableKey'      => $relatedTableKey,
    'apiUrl'        => url('api/user/table-preferences/' . $relatedTableKey),
    'userId'        => (string) ($_SESSION['user_id'] ?? ''),
    'columns'       => $relatedPrefCols,
    'defaultHidden' => $relatedTableDef['defaultHidden'] ?? [],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?></script>
<script src="<?= e(asset('js/related-po.js')) ?>?v=<?= filemtime(sap_reports_public_file('js/related-po.js')) ?: time() ?>"></script>
<?php endif; ?>
<?php if (!empty($canAsideValuation)): ?>
<script src="<?= e(asset('js/po-valuation-report.js')) ?>?v=<?= filemtime(sap_reports_public_file('js/po-valuation-report.js')) ?: time() ?>"></script>
<?php endif; ?>
<script>
(function () {
    try {
        var panel = new URL(window.location.href).searchParams.get('panel') || '';
        if (panel === 'related' && window.pocRelatedPo && typeof window.pocRelatedPo.open === 'function') {
            window.pocRelatedPo.open();
        } else if (window.pocRelatedPo && typeof window.pocRelatedPo.close === 'function') {
            window.pocRelatedPo.close();
        }
        if (panel === 'valuation' && window.pocValuationReport && typeof window.pocValuationReport.open === 'function') {
            window.pocValuationReport.open();
        } else if (window.pocValuationReport && typeof window.pocValuationReport.close === 'function' && panel !== 'valuation') {
            window.pocValuationReport.close();
        }
    } catch (_) {}
})();
</script>

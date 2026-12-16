<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 09/12/2026
 * DESCRIPTION : Full-screen Exiting view for one PO (opened from Classic View list)
*/
$home = (string) ($home ?? sap_reports_evol_url('portal_dashboard.php'));
$catalogHome = (string) ($catalogHome ?? url('/'));
$logoUrl = (string) ($logoUrl ?? sap_reports_logo_url());
$validateUrl = (string) ($validateUrl ?? url('purchase-order/validate'));
$zcostUrl = (string) ($zcostUrl ?? url('zcost'));
$pdfUrl = (string) ($pdfUrl ?? url('purchase-order/pdf'));
$passUrl = (string) ($passUrl ?? url('purchase-order/pass'));
$portalRevertUrl = (string) ($portalRevertUrl ?? url('purchase-order/portal-revert'));
$purchaseOrderUrl = (string) ($purchaseOrderUrl ?? url('purchase-order'));
$validationLogUrl = (string) ($validationLogUrl ?? url('purchase-order/validation-log'));
$usersUrl = (string) ($usersUrl ?? url('purchase-order/users'));
$sendMailUrl = (string) ($sendMailUrl ?? url('purchase-order/send-mail'));
$poCostingUrl = (string) ($poCostingUrl ?? url('po-costing'));
$poSaleCostingUrl = (string) ($poSaleCostingUrl ?? url('posalecosting'));
$existingViewUrl = (string) ($existingViewUrl ?? url('existing-view'));
$existingViewListUrl = rtrim($existingViewUrl, '?&') . '?list=1';
$exitingBaseUrl = (string) ($exitingViewUrl ?? url('existing-view/exiting'));
$costingHomeUrl = $poCostingUrl;
$activePanel = 'classic';
$canPassPo = !empty($canPassPo);
$canPortalRevert = !empty($canPortalRevert);
$startPo = preg_replace('/\D/', '', (string) ($startPo ?? '')) ?? '';
$startMat = in_array(($startMat ?? 'all'), ['fabric', 'trims'], true) ? $startMat : 'all';
$pvLoginUser = trim((string) (
    $_SESSION['username']
    ?? ($_SESSION['user_name'] ?? ($_SESSION['name'] ?? 'User'))
));
$pvLoginInitial = strtoupper(substr($pvLoginUser !== '' ? $pvLoginUser : 'U', 0, 1));
?>
<div class="rpt-app is-existing-view-exiting is-po-sale-costing" id="evePage"
     data-validate-url="<?= e($validateUrl) ?>"
     data-zcost-url="<?= e($zcostUrl) ?>"
     data-pdf-url="<?= e($pdfUrl) ?>"
     data-pass-url="<?= e($passUrl) ?>"
     data-portal-revert-url="<?= e($portalRevertUrl) ?>"
     data-purchase-order-url="<?= e($purchaseOrderUrl) ?>"
     data-validation-log-url="<?= e($validationLogUrl) ?>"
     data-users-url="<?= e($usersUrl) ?>"
     data-send-mail-url="<?= e($sendMailUrl) ?>"
     data-manual-map-url="<?= e((string) ($manualMapUrl ?? url('existing-view/manual-map'))) ?>"
    data-manual-map-delete-url="<?= e((string) ($manualMapDeleteUrl ?? url('existing-view/manual-map-delete'))) ?>"
    data-manual-map-log-url="<?= e((string) ($manualMapLogUrl ?? url('existing-view/manual-map-log'))) ?>"
     data-pass-log-url="<?= e((string) ($passLogUrl ?? url('purchase-order/pass-log'))) ?>"
     data-sent-log-url="<?= e((string) ($sentLogUrl ?? url('po-costing/related-po/sent-log'))) ?>"
     data-release-status-url="<?= e((string) ($releaseStatusUrl ?? url('po-costing/related-po/status'))) ?>"
     data-existing-url="<?= e($existingViewListUrl) ?>"
     data-exiting-url="<?= e($exitingBaseUrl) ?>"
     data-can-pass="<?= $canPassPo ? '1' : '0' ?>"
     data-can-portal-revert="<?= $canPortalRevert ? '1' : '0' ?>"
     data-current-user="<?= e($pvLoginUser) ?>"
     data-start-po="<?= e($startPo) ?>"
     data-start-mat="<?= e($startMat) ?>">

    <header class="rpt-bar is-pcw-top eve-bar">
        <div class="rpt-bar-left">
            <a href="<?= e($home) ?>" class="rpt-brand" aria-label="EVOLV" title="EVOLV Portal Dashboard">
                <img src="<?= e($logoUrl) ?>" alt="evolv">
            </a>
            <a href="<?= e($catalogHome) ?>" class="rpt-home" aria-label="All Reports" title="Reports Catalog">
                <span class="material-icons-round">apps</span>
            </a>
            <a href="<?= e($existingViewListUrl) ?>" class="rpt-home" aria-label="Classic View list" title="Back to Classic View list">
                <span class="material-icons-round">home</span>
            </a>
            <form class="pcw-control-bar eve-control-bar" id="eveHeaderForm"
                  action="<?= e($exitingBaseUrl) ?>" method="get" autocomplete="off" novalidate>
                <label class="pcw-cb-po">
                    <span>PURCH ORD NO</span>
                    <input type="text" id="eveHdrPo" name="po" value="<?= e($startPo) ?>"
                           inputmode="numeric" maxlength="10" autocomplete="off"
                           aria-label="Purchase order number">
                </label>
                <?php if ($startMat !== 'all'): ?>
                <input type="hidden" name="mat_cat" value="<?= e($startMat) ?>">
                <?php endif; ?>
                <button type="submit" class="pcw-cb-btn" id="eveHdrSearchBtn" title="Search">
                    <i class="fas fa-search"></i> SEARCH
                </button>
                <?php if ($canPassPo): ?>
                <button type="button" class="pcw-cb-btn is-pass" id="evePassBtn" hidden disabled
                        title="Pass PO">PASS PO</button>
                <?php endif; ?>
                <?php if ($canPortalRevert): ?>
                <button type="button" class="pcw-cb-btn is-portal-revert" id="evePortalRevertBtn" disabled
                        title="Portal Revert — clear release log + delete PO PDF">PORTAL REVERT</button>
                <?php endif; ?>
                <div class="pcw-cb-status" id="evePassStatus">STATUS : —</div>
                <a href="<?= e($existingViewListUrl) ?>" class="eve-back-btn" id="eveBackBtn" title="Back to Classic View list">
                    <span class="material-icons-round">arrow_back</span>
                    <span>Back to Classic View</span>
                </a>
            </form>
        </div>
        <?php require base_path('app/views/partials/header_nav_right.php'); ?>
    </header>

    <div class="eve-body psc-body poc-body is-full-width">
        <?php require base_path('app/views/PoCostingValidation/partials/poc_sidenav.php'); ?>

        <main class="eve-main" id="eveMain">
            <section class="eve-card" aria-label="Exiting view table">
                <div class="eve-toolbar" role="toolbar" aria-label="Exiting view actions">
                    <div class="eve-metrics is-inline" id="eveMetrics" aria-label="PO header metrics">
                        <div class="eve-met is-mint">
                            <span class="eve-met-ico material-icons-round" aria-hidden="true">shopping_bag</span>
                            <div class="eve-met-body">
                                <span class="eve-met-label">PO Quantity</span>
                                <strong id="eveMetPoQty">—</strong>
                            </div>
                        </div>
                        <div class="eve-met is-lilac">
                            <span class="eve-met-ico material-icons-round" aria-hidden="true">precision_manufacturing</span>
                            <div class="eve-met-body">
                                <span class="eve-met-label">Total BOM Requirement</span>
                                <strong id="eveMetBom">—</strong>
                            </div>
                        </div>
                        <div class="eve-met is-coral">
                            <span class="eve-met-ico material-icons-round" aria-hidden="true">swap_vert</span>
                            <div class="eve-met-body">
                                <span class="eve-met-label">Quantity Variance</span>
                                <strong id="eveMetVar">—</strong>
                            </div>
                        </div>
                        <div class="eve-met is-peach">
                            <span class="eve-met-ico material-icons-round" aria-hidden="true">payments</span>
                            <div class="eve-met-body">
                                <span class="eve-met-label">PO Rate</span>
                                <strong id="eveMetPoRate">—</strong>
                            </div>
                        </div>
                        <div class="eve-met is-cyan">
                            <span class="eve-met-ico material-icons-round" aria-hidden="true">analytics</span>
                            <div class="eve-met-body">
                                <span class="eve-met-label">Avg. Costing Rate</span>
                                <strong id="eveMetCostRate">—</strong>
                            </div>
                        </div>
                    </div>
                    <div class="eve-toolbar-actions">
                        <div class="eve-col-dropdown" id="eveColDropdown">
                            <button type="button" class="eve-tb-btn" id="eveColBtn" title="Show or hide columns">
                                <span class="material-icons-round" aria-hidden="true">view_column</span>
                                <span>Columns</span>
                                <span class="material-icons-round eve-tb-chevron" aria-hidden="true">expand_more</span>
                            </button>
                            <div class="eve-col-menu" id="eveColMenu" role="menu" hidden></div>
                        </div>
                        <button type="button" class="eve-tb-btn is-sales" id="eveSalesBtn" title="Sales Orders List" disabled>
                            <span class="material-icons-round" aria-hidden="true">receipt_long</span>
                            <span>Sales Orders</span>
                        </button>
                        <button type="button" class="eve-tb-btn is-pdf" id="eveOpenPdfBtn" title="Open PO PDF" disabled>
                            <span class="material-icons-round" aria-hidden="true">open_in_new</span>
                            <span>Open PDF</span>
                        </button>
                        <button type="button" class="eve-tb-btn is-sent" id="eveSentBtn" title="Send this PO" disabled>
                            <span class="material-icons-round" aria-hidden="true">send</span>
                            <span>Sent</span>
                        </button>
                        <button type="button" class="eve-tb-btn is-remarks" id="eveRemarksBtn" title="Status &amp; Remarks" disabled>
                            <span class="material-icons-round" aria-hidden="true">forum</span>
                            <span>Remarks</span>
                        </button>
                        <button type="button" class="eve-tb-btn is-audit" id="eveAuditBtn" title="Audit — full PoCosting log activity" disabled>
                            <span class="material-icons-round" aria-hidden="true">fact_check</span>
                            <span>Audit</span>
                        </button>
                        <button type="button" class="eve-tb-btn is-maplog" id="eveMapLogBtn" title="Mapping log — who mapped / changed / removed a costing line">
                            <span class="material-icons-round" aria-hidden="true">history</span>
                            <span>Mapping Log</span>
                        </button>
                        <button type="button" class="eve-tb-btn is-fullscreen" id="eveFullscreenBtn" title="Full screen" aria-pressed="false">
                            <span class="material-icons-round" aria-hidden="true" id="eveFullscreenIco">fullscreen</span>
                            <span id="eveFullscreenTxt">Full screen</span>
                        </button>
                    </div>
                </div>
                <div class="eve-table-wrap">
                    <div class="eve-table-scroll" id="eveTableScroll">
                        <table class="eve-table" id="eveTable">
                            <thead id="eveHead"></thead>
                            <tbody id="eveBody">
                                <tr class="eve-empty is-loading"><td colspan="34"><div class="eve-loading-cell" role="status" aria-live="polite"><span class="eve-orbit" aria-hidden="true"><i></i><i></i><i></i></span><strong>Loading Exiting view</strong><span class="eve-loading-dots" aria-hidden="true"><b></b><b></b><b></b></span><small>Validating PO costing…</small></div></td></tr>
                            </tbody>
                            <tfoot id="eveFoot" hidden></tfoot>
                        </table>
                    </div>
                </div>

                <section class="eve-remarks-inline" id="eveRemarksPanel" aria-label="Status &amp; Remarks">
                    <div class="eve-remarks-topbar">
                        <div class="eve-remarks-topbar-title">
                            <span class="material-icons-round" aria-hidden="true">forum</span>
                            <strong>Status &amp; Remarks</strong>
                            <span class="pcw-history-count" id="eveHistoryCount">—</span>
                        </div>
                        <div class="eve-remarks-topbar-actions">
                            <button type="button" class="rpt-tb-btn" id="eveRemarksHideDetails" title="Hide activity details">Hide</button>
                        </div>
                    </div>
                    <div class="eve-remarks-body">
                        <div class="pcw-activity-compose-row eve-remarks-compose-row">
                            <span class="pcw-activity-avatar" id="eveActivityAvatar" aria-hidden="true"><?= e($pvLoginInitial) ?></span>
                            <div class="pcw-activity-compose" id="eveActivityCompose" aria-label="Write a comment">
                                <textarea id="eveValidateRemarks" rows="2" placeholder="Write a comment… Use @ to mention someone" disabled></textarea>
                                <div class="pcw-mention-menu" id="eveMentionMenu" hidden role="listbox" aria-label="Mention users"></div>
                                <div class="pcw-activity-compose-actions" id="eveActivityComposeActions" hidden>
                                    <small class="pcw-activity-compose-hint">@mention · Ctrl+Enter</small>
                                    <button type="button" class="rpt-tb-btn" id="eveValidateCancel">Cancel</button>
                                    <button type="button" class="rpt-tb-btn rpt-tb-btn-primary" id="eveValidateSave">Save</button>
                                </div>
                            </div>
                        </div>
                        <div class="eve-remarks-feed is-timeline" id="eveHistoryBody" role="list">
                            <div class="pcw-history-empty">Load a PO to see Status &amp; Remarks.</div>
                        </div>
                    </div>
                </section>
            </section>
        </main>
    </div>
</div>
<?php require base_path('app/views/purchaseOrderReport/partials/po_validation_offcanvas.php'); ?>
<?php require base_path('app/views/PoCostingValidation/partials/po_sent_modal.php'); ?>

<div class="pcw-action-offcanvas is-activity is-audit" id="eveAuditModal" hidden aria-hidden="true">
    <div class="pcw-action-offcanvas-backdrop" id="eveAuditBackdrop"></div>
    <aside class="pcw-action-offcanvas-panel pcw-activity-panel eve-audit-panel" role="dialog" aria-modal="true" aria-labelledby="eveAuditTitle">
        <div class="pcw-activity-topbar">
            <div class="pcw-activity-topbar-title">
                <span class="material-icons-round" aria-hidden="true">fact_check</span>
                <strong id="eveAuditTitle">Audit</strong>
                <span class="pcw-history-count" id="eveAuditCount">—</span>
            </div>
            <div class="pcw-activity-topbar-actions">
                <button type="button" class="rpt-tb-btn" id="eveAuditHideDetails" title="Hide audit details">Hide</button>
                <button type="button" class="pcw-cdm-close" id="eveAuditClose" aria-label="Close">&times;</button>
            </div>
        </div>
        <div class="pcw-action-offcanvas-body is-activity-body is-audit-body">
            <div class="eve-audit-feed" id="eveAuditBody" role="list">
                <div class="pcw-history-empty">Load a PO to see audit activity.</div>
            </div>
        </div>
    </aside>
</div>

<div class="pcw-formula-pop" id="eveFormulaPop" hidden role="dialog" aria-modal="false" aria-labelledby="eveFormulaTitle">
    <button type="button" class="pcw-formula-close" id="eveFormulaClose" aria-label="Close">&times;</button>
    <div class="pcw-formula-head">
        <strong id="eveFormulaTitle">—</strong>
        <p id="eveFormulaDesc"></p>
    </div>
    <div class="pcw-formula-formula" id="eveFormulaExpr" hidden>
        <div class="pcw-formula-formula-label">
            <span class="pcw-formula-sigma" aria-hidden="true">Σ</span>
            <span id="eveFormulaExprLabel">SAP API COLUMN</span>
        </div>
        <code id="eveFormulaExprText"></code>
    </div>
    <div class="pcw-formula-steps" id="eveFormulaSteps" hidden>
        <div class="pcw-formula-steps-label">VALUE DETAIL</div>
        <ul id="eveFormulaStepsList"></ul>
        <div class="pcw-formula-result" id="eveFormulaResult"></div>
    </div>
    <div class="pcw-formula-example" id="eveFormulaExample" hidden>
        <span>SOURCE</span>
        <p id="eveFormulaExampleText"></p>
    </div>
</div>

<!-- Pass PO → Sales Orders List (per sale order: PO value / budget / actual by material group) -->
<div class="eve-so-modal" id="eveSoModal" hidden role="dialog" aria-modal="true" aria-labelledby="eveSoTitle">
    <div class="eve-so-backdrop" data-so-close></div>
    <div class="eve-so-card">
        <button type="button" class="eve-so-x" data-so-close aria-label="Close">&times;</button>
        <h3 class="eve-so-title" id="eveSoTitle">Sales Orders List</h3>
        <div class="eve-so-panel">
            <div class="eve-so-linked">LINKED SALES ORDERS FOR PO: <span id="eveSoPo">—</span></div>
            <div class="eve-so-bulk">
                <label class="eve-so-check"><input type="checkbox" id="eveSoAll"> <span>Select all pending</span></label>
                <button type="button" class="eve-so-accept-all" id="eveSoAcceptSel">Accept all selected</button>
            </div>
            <div class="eve-so-list" id="eveSoList"></div>
        </div>
        <div class="eve-so-foot">
            <span class="eve-so-summary" id="eveSoSummary"></span>
            <button type="button" class="eve-so-btn" data-so-close>Cancel</button>
            <button type="button" class="eve-so-btn is-primary" id="eveSoProceed" disabled>Proceed to Pass PO</button>
        </div>
    </div>
</div>

<!-- Status badge → why this row is Valid or Need to Review -->
<div class="eve-map-modal" id="eveStatusModal" hidden role="dialog" aria-modal="true" aria-labelledby="eveStatusTitle">
    <div class="eve-map-backdrop" data-status-close></div>
    <div class="eve-map-card eve-status-card">
        <button type="button" class="eve-map-x" data-status-close aria-label="Close">&times;</button>
        <div class="eve-status-head">
            <span class="eve-badge" id="eveStatusBadge">Status</span>
            <h3 class="eve-map-title" id="eveStatusTitle">Status reason</h3>
        </div>
        <p class="eve-status-reason" id="eveStatusReason"></p>
        <div class="eve-status-checks" id="eveStatusChecks"></div>
        <div class="eve-map-foot eve-status-foot">
            <button type="button" class="eve-so-btn is-primary" data-status-close>Close</button>
        </div>
    </div>
</div>

<!-- Mapping Required → pick the zCOST costing line for a PO item -->
<div class="eve-map-modal" id="eveMapModal" hidden role="dialog" aria-modal="true" aria-labelledby="eveMapTitle">
    <div class="eve-map-backdrop" data-map-close></div>
    <div class="eve-map-card">
        <button type="button" class="eve-map-x" data-map-close aria-label="Close">&times;</button>
        <h3 class="eve-map-title" id="eveMapTitle">Map Costing</h3>
        <div class="eve-map-ctx" id="eveMapCtx"></div>
        <div class="eve-map-tools">
            <div class="eve-map-search">
                <span class="material-icons-round" aria-hidden="true">search</span>
                <input type="search" id="eveMapSearch" placeholder="Search in costing description…" autocomplete="off">
            </div>
            <label class="eve-map-all"><input type="checkbox" id="eveMapAllQuote"> <span>All quotations</span></label>
        </div>
        <div class="eve-map-head" aria-hidden="true">
            <span></span><span>Quotation</span><span>ZCOST Item</span><span>Section</span>
            <span>Costing Description</span><span class="num">Total INR</span><span class="num">Gross</span><span>UOM</span><span>Remarks</span>
        </div>
        <div class="eve-map-list" id="eveMapList"></div>
        <div class="eve-map-foot">
            <span class="eve-map-note" id="eveMapNote"></span>
            <button type="button" class="eve-so-btn is-danger" id="eveMapRemove" hidden>Remove mapping</button>
            <button type="button" class="eve-so-btn" data-map-close>Cancel</button>
            <button type="button" class="eve-so-btn is-primary" id="eveMapApply" disabled>Save mapping</button>
        </div>
    </div>
</div>

<!-- Mapping Log → who mapped / changed / removed which costing line -->
<div class="eve-map-modal" id="eveLogModal" hidden role="dialog" aria-modal="true" aria-labelledby="eveLogTitle">
    <div class="eve-map-backdrop" data-log-close></div>
    <div class="eve-map-card eve-log-card">
        <button type="button" class="eve-map-x" data-log-close aria-label="Close">&times;</button>
        <h3 class="eve-map-title" id="eveLogTitle">Mapping Log</h3>
        <div class="eve-map-tools">
            <div class="eve-map-search">
                <span class="material-icons-round" aria-hidden="true">search</span>
                <input type="search" id="eveLogSearch" placeholder="Search item, material, user, line…" autocomplete="off">
            </div>
            <button type="button" class="eve-so-btn" id="eveLogRefresh">Refresh</button>
        </div>
        <div class="eve-log-head" aria-hidden="true">
            <span>When</span><span>User</span><span>Action</span><span>PO Item</span><span>Old costing line</span><span>New costing line</span>
        </div>
        <div class="eve-map-list eve-log-list" id="eveLogList"></div>
        <div class="eve-map-foot">
            <span class="eve-map-note" id="eveLogNote"></span>
            <button type="button" class="eve-so-btn" data-log-close>Close</button>
        </div>
    </div>
</div>

<script src="<?= e(asset('js/existing-view-cache.js')) ?>"></script>
<script src="<?= e(asset('js/existing-view-table.js')) ?>"></script>
<script src="<?= e(asset('js/existing-view-exiting.js')) ?>"></script>

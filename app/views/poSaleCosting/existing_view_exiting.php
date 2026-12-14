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

    <div class="eve-body poc-body is-full-width">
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
                                <tr class="eve-empty"><td colspan="36">Loading Exiting view…</td></tr>
                            </tbody>
                            <tfoot id="eveFoot" hidden></tfoot>
                        </table>
                    </div>
                </div>
            </section>
        </main>
    </div>
</div>
<?php require base_path('app/views/purchaseOrderReport/partials/po_validation_offcanvas.php'); ?>
<?php require base_path('app/views/PoCostingValidation/partials/po_sent_modal.php'); ?>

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

<script src="<?= e(asset('js/existing-view-cache.js')) ?>"></script>
<script src="<?= e(asset('js/existing-view-table.js')) ?>"></script>
<script src="<?= e(asset('js/existing-view-exiting.js')) ?>"></script>

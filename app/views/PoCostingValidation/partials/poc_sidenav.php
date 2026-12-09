<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 28/11/2026
 * DESCRIPTION : Shared PO Costing icon rail (Classic / Released / Receive / Sent / …)
 */
$costingHomeUrl = (string) ($costingHomeUrl ?? $poCostingUrl ?? url('po-costing'));
$poSaleCostingUrl = (string) ($poSaleCostingUrl ?? url('posalecosting'));
$existingViewUrl = (string) ($existingViewUrl ?? url('existing-view'));
$activePanel = strtolower(trim((string) ($activePanel ?? '')));
if ($activePanel === 'existing') {
    $activePanel = 'classic';
}

// Released Po page removed
$canAsideDashboard = false;
if (!isset($canAsideReceive)) {
    $canAsideReceive = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'receive')
        : true;
}
if (!isset($canAsideSent)) {
    $canAsideSent = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'sent')
        : true;
}
if (!isset($canAsideWorkflow)) {
    $canAsideWorkflow = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'workflow')
        : true;
}
if (!isset($canAsideApproved)) {
    $canAsideApproved = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'approved')
        : true;
}
if (!isset($canAsideRelated)) {
    $canAsideRelated = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'related')
        : true;
}
// Search PO page removed
$canAsideSearchPo = false;
if (!isset($canAsideValuation)) {
    $canAsideValuation = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'valuation_report')
        : true;
}
if (!isset($canAsideClassicView)) {
    $canAsideClassicView = function_exists('sap_reports_user_can')
        ? sap_reports_user_can('po-costing', 'classic_view')
        : true;
}
if (!isset($canAsidePoSaleCosting)) {
    $canAsidePoSaleCosting = function_exists('sap_reports_user_can')
        ? (
            sap_reports_user_can('po-costing', 'po_sale_costing')
            || sap_reports_user_can('posalecosting', 'view')
        )
        : true;
}

$panelHref = static function (string $panel) use ($costingHomeUrl): string {
    $panel = trim($panel);
    if ($panel === '' || $panel === 'dashboard') {
        return $costingHomeUrl;
    }
    $sep = (strpos($costingHomeUrl, '?') !== false) ? '&' : '?';
    return $costingHomeUrl . $sep . 'panel=' . rawurlencode($panel);
};

$isOn = static function (string $key) use ($activePanel): string {
    return $activePanel === $key ? ' is-active' : '';
};
$ariaSel = static function (string $key) use ($activePanel): string {
    return $activePanel === $key ? 'true' : 'false';
};
?>
<aside class="poc-sidenav is-icons-only" aria-label="PO Costing sections">
    <nav class="poc-sidenav-menu" role="tablist" aria-label="PO Costing Sections">
        <?php if (!empty($canAsideClassicView)): ?>
        <a href="<?= e($existingViewUrl) ?>" class="poc-sidenav-item<?= e($isOn('classic')) ?>" data-access="classic_view"
           title="Classic View — PO list, then full-screen Exiting view.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">table_view</span></span>
            <span class="poc-sidenav-copy">Classic View</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsidePoSaleCosting)): ?>
        <a href="<?= e($poSaleCostingUrl) ?>" class="poc-sidenav-item<?= e($isOn('sale')) ?>" data-access="po_sale_costing"
           title="Released PO — search a PO and validate item-wise costing.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">assignment_turned_in</span></span>
            <span class="poc-sidenav-copy">Released PO</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsideReceive)): ?>
        <a href="<?= e($panelHref('received')) ?>" class="poc-sidenav-item<?= e($isOn('received')) ?>" data-poc-panel="received" data-access="receive" role="tab" aria-selected="<?= e($ariaSel('received')) ?>"
           title="Receive PO — inbox of POs sent / assigned to you.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">move_to_inbox</span></span>
            <span class="poc-sidenav-copy">Receive PO</span>
            <span class="poc-tab-badge is-recv" id="pocTabBadgeRecv">0</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsideSent)): ?>
        <a href="<?= e($panelHref('sent')) ?>" class="poc-sidenav-item<?= e($isOn('sent')) ?>" data-poc-panel="sent" data-access="sent" role="tab" aria-selected="<?= e($ariaSel('sent')) ?>"
           title="Sent PO — POs you forwarded or mailed.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">send</span></span>
            <span class="poc-sidenav-copy">Sent PO</span>
            <span class="poc-tab-badge is-sent" id="pocTabBadgeSent">0</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsideWorkflow)): ?>
        <a href="<?= e($panelHref('workflow')) ?>" class="poc-sidenav-item<?= e($isOn('workflow')) ?>" data-poc-panel="workflow" data-access="workflow" role="tab" aria-selected="<?= e($ariaSel('workflow')) ?>"
           title="Workflow — configure who reviews / approves POs.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">account_tree</span></span>
            <span class="poc-sidenav-copy">Workflow</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsideApproved)): ?>
        <a href="<?= e($panelHref('approved')) ?>" class="poc-sidenav-item<?= e($isOn('approved')) ?>" data-poc-panel="approved" data-access="approved" role="tab" aria-selected="<?= e($ariaSel('approved')) ?>"
           title="Approved PO — completed / approved purchase orders.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">verified</span></span>
            <span class="poc-sidenav-copy">Approved PO</span>
            <span class="poc-tab-badge is-approved" id="pocTabBadgeApproved">0</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsideRelated)): ?>
        <a href="<?= e($panelHref('related')) ?>" class="poc-sidenav-item<?= e($isOn('related')) ?>" data-poc-panel="related" data-access="view" role="tab" aria-selected="<?= e($ariaSel('related')) ?>"
           title="Draft PO — NotApproved / draft quotations.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">link</span></span>
            <span class="poc-sidenav-copy">Draft PO</span>
        </a>
        <?php endif; ?>

        <?php if (!empty($canAsideValuation)): ?>
        <a href="<?= e($panelHref('valuation')) ?>" class="poc-sidenav-item<?= e($isOn('valuation')) ?>" data-poc-panel="valuation" data-access="valuation_report" role="tab" aria-selected="<?= e($ariaSel('valuation')) ?>"
           title="PO Validation Report — Pending / Review / Released / Approved KPIs.">
            <span class="poc-sidenav-ico" aria-hidden="true"><span class="material-icons-round">fact_check</span></span>
            <span class="poc-sidenav-copy">PO Validation Report</span>
        </a>
        <?php endif; ?>
    </nav>
</aside>

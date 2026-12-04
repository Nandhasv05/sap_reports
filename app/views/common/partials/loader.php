<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 05/11/2026
 * DESCRIPTION : App-wide loading spinner (logo + ring + message)
 * Optional: $loaderVisible, $loaderMessage, $loaderSteps, $pageTitle
 */
$loaderVisible = (bool) ($loaderVisible ?? true);
$loaderAutoHide = (bool) ($loaderAutoHide ?? false);
$loaderSteps = is_array($loaderSteps ?? null) ? array_values(array_filter(array_map('strval', $loaderSteps))) : [];
$loaderMessage = trim((string) ($loaderMessage ?? ''));
if ($loaderMessage === '' && $loaderSteps !== []) {
    $loaderMessage = (string) $loaderSteps[0];
}
if ($loaderMessage === '') {
    $title = trim((string) ($pageTitle ?? ''));
    $loaderMessage = $title !== '' && strcasecmp($title, 'SAP Insight') !== 0 && strcasecmp($title, 'SAP Reports') !== 0
        ? ('Preparing ' . $title . '…')
        : 'Loading…';
}
$loaderLogo = function_exists('sap_reports_logo_url')
    ? sap_reports_logo_url()
    : (function_exists('asset') ? asset('css/zcost/logo.png') : '/sap_reports/public/css/zcost/logo.png');
$loaderStepsJson = htmlspecialchars(json_encode($loaderSteps, JSON_UNESCAPED_UNICODE), ENT_QUOTES, 'UTF-8');
?>
<div class="rpt-spinner is-boot is-colorful<?= $loaderVisible ? ' is-solid' : '' ?><?= !empty($loaderContentScoped) ? ' is-content-scoped' : '' ?>" id="rptSpinner"<?= $loaderVisible ? '' : ' hidden' ?><?= $loaderAutoHide ? ' data-autohide="1"' : '' ?><?= !empty($loaderContentScoped) ? ' data-scope="content"' : '' ?> role="status" aria-live="polite" aria-label="<?= e($loaderMessage) ?>">
    <div class="rpt-boot-card rpt-spinner-card">
        <p class="rpt-loader-kicker" id="rptLoaderKicker" hidden>Released PO</p>
        <div class="rpt-loader" aria-hidden="true">
            <span class="rpt-loader-track"></span>
            <svg class="rpt-loader-svg" viewBox="0 0 48 48" focusable="false">
                <circle class="rpt-loader-svg-track" cx="24" cy="24" r="20" fill="none"></circle>
                <circle class="rpt-loader-svg-arc" cx="24" cy="24" r="20" fill="none"></circle>
            </svg>
            <span class="rpt-loader-ring ring-1"></span>
            <span class="rpt-loader-ring ring-2"></span>
            <span class="rpt-loader-ring ring-3"></span>
            <span class="rpt-loader-logo">
                <img src="<?= e($loaderLogo) ?>" alt="evolv" id="rptLoaderLogo">
            </span>
        </div>
        <p id="rptLoaderMsg"><?= e($loaderMessage) ?></p>
        <p class="rpt-loader-hint" id="rptLoaderHint" hidden></p>
        <span class="rpt-loader-pct" id="rptLoaderPct">0%</span>
        <span class="rpt-boot-bar rpt-loader-bar" id="rptLoaderBarTrack"><i id="rptLoaderBar"></i></span>
    </div>
    <span id="rptLoaderStep" hidden data-steps="<?= $loaderStepsJson ?>"></span>
    <span id="rptLoaderCount" hidden></span>
    <span id="rptLoaderTime" hidden></span>
</div>

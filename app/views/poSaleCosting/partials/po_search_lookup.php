<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 24/11/2026
 * DESCRIPTION : PO Sale Costing — first-screen Find purchase orders (Released Po style)
 */
$lookupBrands = is_array($brands ?? null) ? $brands : [];
?>
<section class="psc-lookup" id="pscLookup" aria-label="Find purchase orders">
    <div class="psc-lookup-orbs" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="psc-lookup-card psc-lk-card">
        <p class="psc-lookup-kicker">Released PO</p>
        <h1>Find purchase orders</h1>
        <p class="psc-lookup-lede">Choose material type and brand, or enter a PO number from SAP.</p>

        <form id="pscLookupForm" class="psc-lookup-form psc-lk-form" autocomplete="off" novalidate>
            <div class="psc-lk-mat-switch" role="radiogroup" aria-label="Material type">
                <button type="button" class="psc-lk-mat on" data-mat="all" aria-pressed="true">All</button>
                <button type="button" class="psc-lk-mat" data-mat="fabric" aria-pressed="false">Fabric</button>
                <button type="button" class="psc-lk-mat" data-mat="trims" aria-pressed="false">Trims</button>
            </div>
            <input type="hidden" id="pscMat" name="mat_cat" value="all">

            <div class="psc-lk-fields">
                <div class="psc-lk-field-block">
                    <span class="psc-lk-field-label">Brand</span>
                    <div class="psc-lk-brand" id="pscLkBrandDropdown" title="Filter by brand name">
                        <input type="hidden" name="brand" id="pscLkBrand" value="">
                        <button type="button" class="psc-lookup-field psc-lk-brand-trigger" id="pscLkBrandTrigger"
                                aria-haspopup="listbox" aria-expanded="false" aria-label="Brand name">
                            <span class="material-icons-round" aria-hidden="true">sell</span>
                            <span class="psc-lk-field-text" id="pscLkBrandLabel">All Brands</span>
                            <span class="material-icons-round psc-lk-chevron" aria-hidden="true">expand_more</span>
                        </button>
                        <div class="psc-lk-dd" id="pscLkBrandMenu" role="listbox" aria-label="Brand" hidden>
                            <div class="psc-lk-dd-search">
                                <span class="material-icons-round" aria-hidden="true">search</span>
                                <input type="text" id="pscLkBrandSearch" placeholder="Type to filter..." autocomplete="off">
                                <button type="button" id="pscLkBrandSearchClear" class="psc-lk-dd-search-clear" hidden title="Clear search">
                                    <span class="material-icons-round">close</span>
                                </button>
                            </div>
                            <div class="psc-lk-dd-list" id="pscLkBrandList">
                                <button type="button" class="psc-lk-dd-option is-checked" data-code="" data-name="all brands" role="option" aria-selected="true">
                                    <span class="psc-lk-dd-name">All Brands</span>
                                    <span class="material-icons-round psc-lk-dd-tick" aria-hidden="true">check</span>
                                </button>
                                <?php foreach ($lookupBrands as $b): ?>
                                    <?php
                                    $bCode = (string) ($b['code'] ?? '');
                                    $bName = (string) ($b['name'] ?? $bCode);
                                    if ($bCode === '') {
                                        continue;
                                    }
                                    ?>
                                    <button type="button" class="psc-lk-dd-option" data-code="<?= e($bCode) ?>" data-name="<?= e(strtolower($bName)) ?>" role="option" aria-selected="false">
                                        <span class="psc-lk-dd-name"><?= e($bName) ?></span>
                                        <span class="psc-lk-dd-code"><?= e($bCode) ?></span>
                                    </button>
                                <?php endforeach; ?>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="psc-lk-field-block">
                    <span class="psc-lk-field-label">Purchase order <em>optional</em></span>
                    <label class="psc-lookup-field" title="Purchase order number">
                        <span class="material-icons-round" aria-hidden="true">receipt_long</span>
                        <input type="search" id="pscPoInput" name="po" value="<?= e($startPo ?? '') ?>"
                               placeholder="e.g. 4000008635"
                               inputmode="numeric" maxlength="10" autocomplete="off"
                               aria-label="Purchase order number">
                    </label>
                </div>
            </div>

            <p class="psc-lookup-error" id="pscLookupError" role="alert" hidden></p>

            <button class="psc-lookup-submit" type="submit" id="pscShowBtn" title="Find purchase orders">
                <span class="material-icons-round" aria-hidden="true">search</span>
                Find POs
            </button>
        </form>
    </div>
</section>

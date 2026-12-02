<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 28/11/2026
 * DESCRIPTION : PO Wise Costing — list report after Show report (Released Po style)
 */
?>
<section class="pcb psc-list" id="pscList" aria-label="Purchase order report" hidden>
    <div class="pcb-kpis" id="pscListKpis">
        <article class="pcb-kpi is-total is-filter" data-status-filter="" title="Show all POs" role="button" tabindex="0">
            <span class="pcb-kpi-icon material-icons-round">description</span>
            <div class="pcb-kpi-body">
                <b id="pscKpiTotal">—</b>
                <small>Total POs</small>
            </div>
        </article>
        <article class="pcb-kpi is-pass is-filter" data-status-filter="PASSED" title="Filter: Valid" role="button" tabindex="0">
            <span class="pcb-kpi-icon material-icons-round">check_circle</span>
            <div class="pcb-kpi-body">
                <b id="pscKpiPassed">—</b>
                <small id="pscKpiPassedPct">Valid</small>
            </div>
        </article>
        <article class="pcb-kpi is-review is-filter" data-status-filter="NEED_TO_REVIEW" title="Filter: Need to Review" role="button" tabindex="0">
            <span class="pcb-kpi-icon material-icons-round">rate_review</span>
            <div class="pcb-kpi-body">
                <b id="pscKpiReview">—</b>
                <small id="pscKpiReviewPct">Need to Review</small>
            </div>
        </article>
        <article class="pcb-kpi is-pending is-filter" data-status-filter="MAPPING_REQUIRED" title="Filter: Mapping Required" role="button" tabindex="0">
            <span class="pcb-kpi-icon material-icons-round">schedule</span>
            <div class="pcb-kpi-body">
                <b id="pscKpiPending">—</b>
                <small id="pscKpiPendingPct">Mapping Required</small>
            </div>
        </article>
        <article class="pcb-kpi is-value">
            <span class="pcb-kpi-icon material-icons-round">payments</span>
            <div class="pcb-kpi-body">
                <b id="pscKpiValue">—</b>
                <small>Total PO Value</small>
            </div>
        </article>
    </div>

    <div class="pcb-table-card">
        <div class="rpt-table-toolbar pcb-table-toolbar">
            <div class="rpt-tb-search">
                <span class="material-icons-round rpt-search-ico">search</span>
                <input type="search" id="pscListSearch" class="rpt-tb-input" placeholder="Quick search PO #, Vendor, Brand…" autocomplete="off" spellcheck="false">
                <button type="button" id="pscListSearchClear" class="rpt-tb-clear" title="Clear search" aria-label="Clear search" style="display:none;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="psc-status-seg" id="pscStatusFilter" role="group" aria-label="Filter by status">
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
                <span class="rpt-tb-count" id="pscListCount">—</span>
                <span class="psc-list-runtime" id="pscListRuntime" hidden>
                    <span class="psc-list-runtime-spin" aria-hidden="true"></span>
                    <span id="pscListRuntimeText">Validating…</span>
                </span>
                <button type="button" class="rpt-tb-btn rpt-tb-btn-excel" id="pscListExcelBtn" title="Download Excel / CSV">
                    <i class="fas fa-file-excel"></i>
                    <span>Excel</span>
                </button>
            </div>
        </div>

        <div class="pcb-table-wrap is-scroll-body" id="pscListTableWrap">
            <div class="pcb-table-scrollx">
                <table class="pcb-table psc-list-table" id="pscListTable">
                    <thead>
                        <tr class="pcb-header-row">
                            <th class="num is-sortable" data-sort="sno">S.No<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="status">Status<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="po">PO Number<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="date">PO Date<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="material">Material<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="brand_name">Brand Name<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="num is-sortable" data-sort="items">Items<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="vendor_name">Vendor Name<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="is-sortable" data-sort="vendor_code">Vendor Code<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="num is-sortable" data-sort="passed">Passed<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="num is-sortable" data-sort="exceptions">Unmatched<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="num is-sortable" data-sort="pending">Pending<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th class="num is-sortable" data-sort="totvalue">Total PO INR Value<span class="pcb-sort-ico" aria-hidden="true"></span></th>
                            <th>Remarks</th>
                            <th>Sent</th>
                            <th>Sent / Receive Log</th>
                            <th>E-Sign</th>
                            <th>Portal Revert</th>
                            <th>View PDF</th>
                        </tr>
                    </thead>
                    <tbody id="pscListBody">
                        <tr class="pcb-empty"><td colspan="19">Loading purchase orders…</td></tr>
                    </tbody>
                    <tfoot id="pscListFoot" hidden>
                        <tr>
                            <th colspan="6" scope="row">Total</th>
                            <th class="num" id="pscFootItems">—</th>
                            <th colspan="2"></th>
                            <th class="num" id="pscFootPassed">—</th>
                            <th class="num" id="pscFootUnmatched">—</th>
                            <th class="num" id="pscFootPending">—</th>
                            <th class="num" id="pscFootValue">—</th>
                            <th colspan="6"></th>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>

        <div class="pcb-pager" id="pscListPager" hidden>
            <span class="rpt-page-info" id="pscListPageInfo">Page 1 of 1</span>
            <div class="rpt-page-controls" role="navigation" aria-label="Table pagination">
                <button type="button" class="rpt-page-btn" id="pscListPrev" title="Previous page" aria-label="Previous page">
                    <i class="fas fa-angle-left"></i>
                </button>
                <button type="button" class="rpt-page-btn" id="pscListNext" title="Next page" aria-label="Next page">
                    <i class="fas fa-angle-right"></i>
                </button>
            </div>
        </div>
    </div>
</section>

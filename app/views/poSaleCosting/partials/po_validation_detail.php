<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 24/11/2026
 * DESCRIPTION : PO Wise Costing Validation detail — summary + PO Items aside + tabs
 */
$canPassPoDetail = !empty($canPassPo);
?>
<section class="pwv-detail" id="pscDetail" aria-label="Released PO" hidden>
    <div class="pwv-detail-top">
        <div class="pwv-summary-row" id="pscSummaryRow">
            <article class="pwv-sum-card is-green">
                <span class="pwv-sum-ico material-icons-round" aria-hidden="true">check_circle</span>
                <div>
                    <span class="pwv-sum-label">Valid</span>
                    <strong id="pscSumValid">—</strong>
                </div>
            </article>
            <article class="pwv-sum-card is-rose">
                <span class="pwv-sum-ico material-icons-round" aria-hidden="true">error</span>
                <div>
                    <span class="pwv-sum-label">Mapping Required</span>
                    <strong id="pscSumMapping">—</strong>
                </div>
            </article>
            <article class="pwv-sum-card is-amber">
                <span class="pwv-sum-ico material-icons-round" aria-hidden="true">warning</span>
                <div>
                    <span class="pwv-sum-label">Need to Review</span>
                    <strong id="pscSumReview">—</strong>
                </div>
            </article>
            <article class="pwv-sum-card is-blue">
                <span class="pwv-sum-ico material-icons-round" aria-hidden="true">payments</span>
                <div>
                    <span class="pwv-sum-label">Total PO Value</span>
                    <strong id="pscSumValue">—</strong>
                </div>
            </article>
        </div>
    </div>

    <div class="pwv-detail-body">
        <?php require base_path('app/views/poSaleCosting/partials/po_items_aside.php'); ?>

        <div class="pwv-main pwv-main-card" id="pscMainPanel">
            <header class="pwv-item-head">
                <div class="pwv-item-head-left">
                    <div class="pwv-item-heading" aria-label="PO Item Summary">
                        <span class="pwv-item-heading-ico" aria-hidden="true">
                            <span class="material-icons-round">inventory_2</span>
                        </span>
                        <span class="pwv-item-heading-copy">
                            <em>Released PO</em>
                            <strong>PO Item Summary</strong>
                        </span>
                    </div>
                </div>
                <div class="pwv-item-head-right">
                    <div class="pwv-item-actions" id="pscItemActions" role="group" aria-label="PO actions">
                        <button type="button" class="rpt-tb-btn" id="pscExitingViewBtn"
                                title="Open Exiting view (full PO table) in a modal" disabled>
                            <span class="material-icons-round" aria-hidden="true">table_view</span>
                            <span>Exiting view</span>
                        </button>
                        <button type="button" class="rpt-tb-btn" id="pscOverallSummaryBtn"
                                title="Open overall PO summary in a modal" disabled>
                            <span class="material-icons-round" aria-hidden="true">analytics</span>
                            <span>Overall Summary</span>
                        </button>
                        <button type="button" class="rpt-tb-btn pcw-pdf-btn pcw-pdf-btn-open" id="pscOpenPdfBtn"
                                title="Open PO PDF in a new tab" disabled>
                            <span class="material-icons-round" aria-hidden="true">open_in_new</span>
                            <span>Open PDF</span>
                        </button>
                        <button type="button" class="rpt-tb-btn rpt-tb-btn-primary" id="pscRemarksBtn"
                                title="Status &amp; Remarks" disabled>
                            <span class="material-icons-round" aria-hidden="true">forum</span>
                            <span>Remarks</span>
                        </button>
                        <button type="button" class="rpt-tb-btn pcw-esign-toolbar-btn" id="pscEsignBtn"
                                title="Open PO E-Signature" disabled>
                            <span class="material-icons-round" aria-hidden="true">draw</span>
                            <span>eSign</span>
                        </button>
                        <button type="button" class="rpt-tb-btn pcw-sent-toolbar-btn" id="pscSentBtn"
                                title="Send this PO to a user" disabled>
                            <span class="material-icons-round" aria-hidden="true">send</span>
                            <span>Sent</span>
                        </button>
                    </div>
                    <em class="pwv-result-badge" id="pscItemStatus">—</em>
                </div>
            </header>

            <div class="pwv-metric-row" id="pscMetricRow">
                <button type="button" class="pwv-metric is-mint" data-metric="po_qty" title="Click for details">
                    <span class="pwv-metric-ico material-icons-round" aria-hidden="true">shopping_bag</span>
                    <div>
                        <span class="pwv-metric-label">PO Quantity</span>
                        <strong id="pscMetPoQty">—</strong>
                    </div>
                </button>
                <button type="button" class="pwv-metric is-lilac" data-metric="bom_qty" title="Click for details">
                    <span class="pwv-metric-ico material-icons-round" aria-hidden="true">precision_manufacturing</span>
                    <div>
                        <span class="pwv-metric-label">Total BOM Requirement</span>
                        <strong id="pscMetBom">—</strong>
                    </div>
                </button>
                <button type="button" class="pwv-metric is-coral" data-metric="qty_var" title="Click for details">
                    <span class="pwv-metric-ico material-icons-round" aria-hidden="true">swap_vert</span>
                    <div>
                        <span class="pwv-metric-label">Quantity Variance</span>
                        <strong id="pscMetVar">—</strong>
                    </div>
                </button>
                <button type="button" class="pwv-metric is-peach" data-metric="po_rate" title="Click for details">
                    <span class="pwv-metric-ico material-icons-round" aria-hidden="true">sell</span>
                    <div>
                        <span class="pwv-metric-label">PO Rate</span>
                        <strong id="pscMetPoRate">—</strong>
                    </div>
                </button>
                <button type="button" class="pwv-metric is-cyan" data-metric="cost_rate" title="Click for details">
                    <span class="pwv-metric-ico material-icons-round" aria-hidden="true">trending_up</span>
                    <div>
                        <span class="pwv-metric-label">Avg. Costing Rate</span>
                        <strong id="pscMetCostRate">—</strong>
                    </div>
                </button>
            </div>

            <div class="pwv-tabs" role="tablist">
                <button type="button" class="pwv-tab is-on" role="tab" aria-selected="true" data-tab="exiting">Sale Order Wise Validation</button>
                <button type="button" class="pwv-tab" role="tab" aria-selected="false" data-tab="bom">BOM Details</button>
                <button type="button" class="pwv-tab" role="tab" aria-selected="false" data-tab="costing">Costing Details</button>
                <button type="button" class="pwv-tab" role="tab" aria-selected="false" data-tab="charges">Additional Charges</button>
                <button type="button" class="pwv-tab" role="tab" aria-selected="false" data-tab="summary">Validation Summary</button>
            </div>

            <div class="pwv-tab-panels">
                <div class="pwv-tab-panel" data-panel="so" role="tabpanel" hidden>
                    <div class="pwv-table-wrap">
                        <table class="pwv-table is-detail">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Sales Order</th>
                                    <th title="style">FG Material</th>
                                    <th title="so_qty">Garment Qty (EA)</th>
                                    <th>BOM Cons. (Piece)</th>
                                    <th>Wastage %</th>
                                    <th>BOM Req. Qty (EA)</th>
                                    <th>Costing Req. Qty (EA)</th>
                                    <th>Costing Rate (₹)</th>
                                    <th>PO Rate (₹)</th>
                                    <th>Qty Variance (EA)</th>
                                    <th>Rate Variance (₹)</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody id="pscSoBody"></tbody>
                            <tfoot id="pscSoFoot" hidden>
                                <tr class="pwv-table-foot">
                                    <th colspan="3">Total</th>
                                    <th id="pscSoTotGarment">—</th>
                                    <th>—</th>
                                    <th>—</th>
                                    <th id="pscSoTotBomReq">—</th>
                                    <th id="pscSoTotCostReq">—</th>
                                    <th>—</th>
                                    <th>—</th>
                                    <th id="pscSoTotQtyVar">—</th>
                                    <th>—</th>
                                    <th></th>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
                <div class="pwv-tab-panel" data-panel="bom" role="tabpanel" hidden>
                    <div class="psc-exiting-toolbar" id="pscBomToolbar" role="toolbar" aria-label="BOM Details columns">
                        <div class="rpt-cat-dropdown" id="pscBomColDropdown">
                            <button type="button" class="rpt-tb-btn" id="pscBomColBtn" title="Show or hide columns (saved in this browser)">
                                <span class="material-icons-round" aria-hidden="true">view_column</span>
                                <span>Columns</span>
                                <span class="material-icons-round rpt-cat-dd-arrow" style="font-size:14px;" aria-hidden="true">expand_more</span>
                            </button>
                            <div class="rpt-cat-dd-menu psc-exiting-col-menu" id="pscBomColMenu" role="menu"></div>
                        </div>
                        <button type="button" class="rpt-tb-btn" id="pscBomFilterBtn" title="Show column filter inputs">
                            <span class="material-icons-round" aria-hidden="true">filter_list</span>
                            <span>Column Filters</span>
                            <span class="rpt-tb-badge" id="pscBomFilterBadge" hidden>0</span>
                        </button>
                        <span class="psc-exiting-col-save" id="pscBomColSave" role="status" aria-live="polite" hidden></span>
                        <button type="button" class="rpt-tb-btn rpt-tb-btn-reset" id="pscBomClearFiltersBtn" title="Clear column filters" hidden>
                            <span class="material-icons-round" aria-hidden="true">restart_alt</span>
                            <span>Clear Filters</span>
                        </button>
                    </div>
                    <div class="pwv-table-wrap">
                        <table class="pwv-table is-detail psc-bom-table" id="pscBomTable">
                            <thead id="pscBomHead">
                                <tr class="rpt-header-row">
                                    <th data-col-id="sno">#</th>
                                    <th data-col-id="salordno">Sales Order</th>
                                    <th data-col-id="material">Material</th>
                                    <th data-col-id="fg_order_qty" title="SaleOrderQuantity">FG Order QTY</th>
                                    <th data-col-id="fg_qty_bom" title="FG_HEAD_QTY">FG QTY (BOM)</th>
                                    <th data-col-id="required_qty_bom" title="ReqBOMQuantity">Required QTY (BOM)</th>
                                    <th data-col-id="consumption" title="ReqBOMQuantity / FG QTY (BOM)">CONSUMPTION</th>
                                    <th data-col-id="total_req_with_cons" title="FG QTY (BOM) × CONSUMPTION">Total Req.Qty with Consumption</th>
                                    <th data-col-id="total_so_qty" title="Σ ReqBOMQuantity">Total SO QTY</th>
                                    <th data-col-id="so_wise_qty" title="OrderQuantity × Total Req.Qty with Consumption / Total SO QTY">SO Wise QTY</th>
                                    <th data-col-id="so_wise_value" title="PO Rate × SO Wise QTY × CONSUMPTION">SO Wise Value</th>
                                    <th data-col-id="waste">Waste %</th>
                                    <th data-col-id="ouom">UOM</th>
                                </tr>
                            </thead>
                            <tbody id="pscBomBody"></tbody>
                            <tfoot id="pscBomFoot" hidden>
                                <tr class="pwv-table-foot">
                                    <th colspan="3">Total</th>
                                    <th id="pscBomTotFgOrder" data-col-id="fg_order_qty">—</th>
                                    <th id="pscBomTotFgBom" data-col-id="fg_qty_bom">—</th>
                                    <th id="pscBomTotReq" data-col-id="required_qty_bom">—</th>
                                    <th data-col-id="consumption">—</th>
                                    <th id="pscBomTotReqCons" data-col-id="total_req_with_cons">—</th>
                                    <th id="pscBomTotSoQty" data-col-id="total_so_qty">—</th>
                                    <th id="pscBomTotSoWiseQty" data-col-id="so_wise_qty">—</th>
                                    <th id="pscBomTotSoWiseVal" data-col-id="so_wise_value">—</th>
                                    <th data-col-id="waste">—</th>
                                    <th data-col-id="ouom"></th>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
                <div class="pwv-tab-panel" data-panel="costing" role="tabpanel" hidden>
                    <div class="psc-costing-toolbar psc-exiting-toolbar" role="toolbar" aria-label="Costing mapping and columns">
                        <div class="rpt-cat-dropdown" id="pscCostColDropdown">
                            <button type="button" class="rpt-tb-btn" id="pscCostColBtn" title="Show or hide columns (saved in this browser)">
                                <span class="material-icons-round" aria-hidden="true">view_column</span>
                                <span>Columns</span>
                                <span class="material-icons-round rpt-cat-dd-arrow" style="font-size:14px;" aria-hidden="true">expand_more</span>
                            </button>
                            <div class="rpt-cat-dd-menu psc-exiting-col-menu" id="pscCostColMenu" role="menu"></div>
                        </div>
                        <button type="button" class="rpt-tb-btn" id="pscCostFilterBtn" title="Show column filter inputs">
                            <span class="material-icons-round" aria-hidden="true">filter_list</span>
                            <span>Column Filters</span>
                            <span class="rpt-tb-badge" id="pscCostFilterBadge" hidden>0</span>
                        </button>
                        <span class="psc-exiting-col-save" id="pscCostColSave" role="status" aria-live="polite" hidden></span>
                        <button type="button" class="rpt-tb-btn psc-remap-btn" id="pscChangeMapBtn"
                                title="Select another costing row and save mapping again" hidden>
                            <span class="material-icons-round" aria-hidden="true">sync_alt</span>
                            <span id="pscChangeMapBtnLabel">Change Mapping</span>
                        </button>
                        <button type="button" class="rpt-tb-btn rpt-tb-btn-reset" id="pscCostClearFiltersBtn" title="Clear column filters" hidden>
                            <span class="material-icons-round" aria-hidden="true">restart_alt</span>
                            <span>Clear Filters</span>
                        </button>
                    </div>
                    <div class="pwv-table-wrap">
                        <table class="pwv-table is-detail psc-costing-map-table" id="pscCostTable">
                            <thead id="pscCostHead">
                                <tr class="rpt-header-row">
                                    <th data-col-id="sno">#</th>
                                    <th data-col-id="quotation">Quotation</th>
                                    <th data-col-id="section">Section</th>
                                    <th data-col-id="po_mat_desc" title="PO MaterialDesc — source for mapping">PO Material Desc</th>
                                    <th data-col-id="mapped_by" title="Match key used to link PO desc → zCOST MAKTX (e.g. QR LABEL)">Mapped By</th>
                                    <th data-col-id="costing_matrix" title="zCOST MAKTX — costing matrix description">Costing Matrix</th>
                                    <th data-col-id="budget_cons">Budget Cons.</th>
                                    <th data-col-id="budget_rate">Budget Rate</th>
                                    <th data-col-id="actual_cost">Actual Cost</th>
                                    <th data-col-id="variance_pct">Variance %</th>
                                </tr>
                            </thead>
                            <tbody id="pscCostBody"></tbody>
                            <tfoot id="pscCostFoot" hidden>
                                <tr class="pwv-table-foot">
                                    <th colspan="6">Total</th>
                                    <th id="pscCostTotCons" data-col-id="budget_cons">—</th>
                                    <th data-col-id="budget_rate">—</th>
                                    <th id="pscCostTotActual" data-col-id="actual_cost">—</th>
                                    <th data-col-id="variance_pct">—</th>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
                <div class="pwv-tab-panel" data-panel="charges" role="tabpanel" hidden>
                    <div class="psc-charges-panel" id="pscChargesPanel" aria-label="PO additional charges">
                        <div class="psc-exiting-toolbar" id="pscChargesToolbar" role="toolbar" aria-label="Additional Charges columns">
                            <div class="rpt-cat-dropdown" id="pscChargesColDropdown">
                                <button type="button" class="rpt-tb-btn" id="pscChargesColBtn" title="Show or hide columns (saved in this browser)">
                                    <span class="material-icons-round" aria-hidden="true">view_column</span>
                                    <span>Columns</span>
                                    <span class="material-icons-round rpt-cat-dd-arrow" style="font-size:14px;" aria-hidden="true">expand_more</span>
                                </button>
                                <div class="rpt-cat-dd-menu psc-exiting-col-menu" id="pscChargesColMenu" role="menu"></div>
                            </div>
                            <button type="button" class="rpt-tb-btn" id="pscChargesFilterBtn" title="Show column filter inputs">
                                <span class="material-icons-round" aria-hidden="true">filter_list</span>
                                <span>Column Filters</span>
                                <span class="rpt-tb-badge" id="pscChargesFilterBadge" hidden>0</span>
                            </button>
                            <span class="psc-exiting-col-save" id="pscChargesColSave" role="status" aria-live="polite" hidden></span>
                            <button type="button" class="rpt-tb-btn rpt-tb-btn-reset" id="pscChargesClearFiltersBtn" title="Clear column filters" hidden>
                                <span class="material-icons-round" aria-hidden="true">restart_alt</span>
                                <span>Clear Filters</span>
                            </button>
                        </div>
                        <span id="pscChargeGrandCurr" hidden>INR</span>
                        <span id="pscChargesStatus" class="psc-charges-status" hidden></span>
                        <div class="pwv-table-wrap">
                            <table class="pwv-table is-detail psc-charges-table is-wide" id="pscChargesTable">
                                <thead id="pscChargesHead">
                                    <tr class="rpt-header-row">
                                        <th class="num" data-col-id="sub" title="PO Net">Subtotal</th>
                                        <th class="num" data-col-id="discount" title="Discount">Discount<span class="psc-ch-tag">[Charge]</span></th>
                                        <th class="num" data-col-id="freight" title="to_Cond Freight">Freight<span class="psc-ch-tag">[Charge]</span></th>
                                        <th class="num" data-col-id="moq" title="to_Cond MOQ">MOQ<span class="psc-ch-tag">[Charge]</span></th>
                                        <th class="num" data-col-id="other" title="to_Cond Other">Other<span class="psc-ch-tag">[Charge]</span></th>
                                        <th class="num" data-col-id="screen" title="to_Cond Screen">Screen<span class="psc-ch-tag">[Charge]</span></th>
                                        <th class="num" data-col-id="bank" title="to_Cond Bank">Bank<span class="psc-ch-tag">[Charge]</span></th>
                                        <th class="num" data-col-id="sgst" title="to_GST.sgst">SGST<span class="psc-ch-tag">[Tax]</span></th>
                                        <th class="num" data-col-id="cgst" title="to_GST.cgst">CGST<span class="psc-ch-tag">[Tax]</span></th>
                                        <th class="num" data-col-id="igst" title="to_GST.igst">IGST<span class="psc-ch-tag">[Tax]</span></th>
                                        <th class="num" data-col-id="total">Total P.O Value</th>
                                    </tr>
                                </thead>
                                <tbody id="pscChargesBody"></tbody>
                                <tfoot id="pscChargesFoot" hidden>
                                    <tr class="pwv-table-foot">
                                        <th colspan="10" class="num">Grand Total</th>
                                        <th class="num is-total" id="pscChargesTotGrand" data-col-id="total">—</th>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                </div>
                <div class="pwv-tab-panel" data-panel="summary" role="tabpanel" hidden>
                    <div class="psc-summary-panel" id="pscSummaryPanel">
                        <div class="psc-summary-hero" id="pscSummaryHero">
                            <div>
                                <span class="psc-summary-kicker">Validation Summary</span>
                                <strong id="pscSummaryTitle">Select a PO item</strong>
                                <p class="pwv-item-meta" id="pscSummaryMeta">Material · UOM</p>
                            </div>
                            <em class="pwv-result-badge is-ok" id="pscSummaryBadge">—</em>
                        </div>
                        <div class="psc-summary-metrics" id="pscSummaryMetrics"></div>
                        <div class="psc-summary-charts" id="pscSummaryCharts">
                            <article class="pwv-card psc-summary-card psc-chart-card">
                                <h3>PO Coverage</h3>
                                <div class="psc-chart-wrap">
                                    <canvas id="pscChartCoverage" aria-label="PO vs BOM coverage chart"></canvas>
                                </div>
                                <ul class="psc-chart-legend" id="pscChartCoverageLegend"></ul>
                            </article>
                            <article class="pwv-card psc-summary-card psc-chart-card">
                                <h3>PO Rate vs Costing Rate</h3>
                                <div class="psc-chart-wrap">
                                    <canvas id="pscChartRates" aria-label="PO rate vs costing rate chart"></canvas>
                                </div>
                                <ul class="psc-chart-legend" id="pscChartRatesLegend"></ul>
                            </article>
                            <article class="pwv-card psc-summary-card psc-chart-card">
                                <h3>Actual vs Budget</h3>
                                <div class="psc-chart-wrap">
                                    <canvas id="pscChartCost" aria-label="Actual vs budget cost chart"></canvas>
                                </div>
                                <ul class="psc-chart-legend" id="pscChartCostLegend"></ul>
                            </article>
                            <article class="pwv-card psc-summary-card psc-chart-card">
                                <h3>Line Status Mix</h3>
                                <div class="psc-chart-wrap">
                                    <canvas id="pscChartStatus" aria-label="Validation status mix chart"></canvas>
                                </div>
                                <ul class="psc-chart-legend" id="pscChartStatusLegend"></ul>
                            </article>
                        </div>
                        <div class="psc-summary-grid is-four">
                            <article class="pwv-card psc-summary-card">
                                <h3>Checks</h3>
                                <ul class="pwv-checks" id="pscSummaryChecks"></ul>
                            </article>
                            <article class="pwv-card psc-summary-card">
                                <h3>Costing Snapshot</h3>
                                <dl class="psc-summary-dl" id="pscSummaryCosting"></dl>
                            </article>
                            <article class="pwv-card psc-summary-card">
                                <h3>PO Data vs Costing Data</h3>
                                <dl class="psc-summary-dl" id="pscSummaryCompare"></dl>
                            </article>
                            <article class="pwv-card psc-summary-card">
                                <h3>Quantity &amp; Cost Summary</h3>
                                <dl class="psc-summary-dl" id="pscSummaryQty"></dl>
                                <dl class="psc-summary-dl psc-summary-dl-gap" id="pscSummaryCostRollup"></dl>
                            </article>
                        </div>
                    </div>
                </div>
                <div class="pwv-tab-panel is-on" data-panel="exiting" role="tabpanel">
                    <div class="psc-exiting-toolbar" id="pscExitingToolbar" role="toolbar" aria-label="Sale Order Wise Validation columns">
                        <div class="rpt-cat-dropdown" id="pscExitingColDropdown">
                            <button type="button" class="rpt-tb-btn" id="pscExitingColBtn" title="Show or hide columns (saved in this browser)">
                                <span class="material-icons-round" aria-hidden="true">view_column</span>
                                <span>Columns</span>
                                <span class="material-icons-round rpt-cat-dd-arrow" style="font-size:14px;" aria-hidden="true">expand_more</span>
                            </button>
                            <div class="rpt-cat-dd-menu psc-exiting-col-menu" id="pscExitingColMenu" role="menu"></div>
                        </div>
                        <button type="button" class="rpt-tb-btn" id="pscExitingFilterBtn" title="Show column filter inputs">
                            <span class="material-icons-round" aria-hidden="true">filter_list</span>
                            <span>Column Filters</span>
                            <span class="rpt-tb-badge" id="pscExitingFilterBadge" hidden>0</span>
                        </button>
                        <span class="psc-exiting-col-save" id="pscExitingColSave" role="status" aria-live="polite" hidden></span>
                        <button type="button" class="rpt-tb-btn rpt-tb-btn-reset" id="pscExitingClearFiltersBtn" title="Clear column filters" hidden>
                            <span class="material-icons-round" aria-hidden="true">restart_alt</span>
                            <span>Clear Filters</span>
                        </button>
                    </div>
                    <div class="pwv-table-wrap">
                        <table class="pwv-table is-detail psc-exiting-table is-wide" id="pscExitingTable">
                            <thead id="pscExitingHead">
                                <tr class="rpt-header-row" id="pscExitingHeaderRow">
                                    <th data-col-id="pono">PO Number</th>
                                    <th data-col-id="po_date">PO Date</th>
                                    <th data-col-id="poitem">PO Item</th>
                                    <th data-col-id="salordno">Sale Order</th>
                                    <th data-col-id="quotation">Quotation</th>
                                    <th data-col-id="style">FG Material</th>
                                    <th data-col-id="fg_material_desc">FG Material Description</th>
                                    <th class="num" data-col-id="so_qty">FG Qty</th>
                                    <th class="num" data-col-id="fg_qty_bom">FG QTY (as per BOM)</th>
                                    <th data-col-id="material">PO Material</th>
                                    <th data-col-id="mat_desc">PO Material Description</th>
                                    <th data-col-id="matgroup">PO Material Group</th>
                                    <th class="num" data-col-id="required_qty_bom">Component Req. Qty (as per BOM)</th>
                                    <th class="num" data-col-id="consumption">CONSUMPTION</th>
                                    <th class="num" data-col-id="total_req_with_cons">Total Req.Qty</th>
                                    <th class="num" data-col-id="tot_poqty">PO QTY</th>
                                    <th class="num" data-col-id="total_so_qty">Total SO QTY</th>
                                    <th class="num" data-col-id="so_wise_qty">SO Wise QTY</th>
                                    <th class="num" data-col-id="so_wise_value">SO Wise PO Value</th>
                                    <th data-col-id="ouom">UOM</th>
                                    <th class="num" data-col-id="per_rate">Per Rate</th>
                                    <th class="num" data-col-id="totvalue">Total Value</th>
                                    <th data-col-id="po_currency">PO Currency</th>
                                    <th class="num" data-col-id="budgeted_cons">Budget Consumption</th>
                                    <th class="num" data-col-id="budget_per_price">Budget Per.Price</th>
                                    <th data-col-id="budget_currency">Budget Currency</th>
                                    <th class="num" data-col-id="budget_conv_rt">Budget Conv RT</th>
                                    <th class="num" data-col-id="budget_cost_per_gmt">Budget Cost Per Garment</th>
                                    <th class="num" data-col-id="conv">CONV</th>
                                    <th data-col-id="buom">BUOM</th>
                                    <th class="num" data-col-id="porate">PO Rate</th>
                                    <th class="num" data-col-id="actual_cost">Actual cost</th>
                                    <th data-col-id="status">Status</th>
                                </tr>
                                <tr class="rpt-filter-row psc-exiting-filter-row" id="pscExitingFilterRow" hidden>
                                    <!-- filled by JS -->
                                </tr>
                            </thead>
                            <tbody id="pscExitingBody"></tbody>
                            <tfoot id="pscExitingFoot" hidden></tfoot>
                        </table>
                    </div>
                </div>
            </div>

            <div class="pwv-lower-grid" id="pscLowerGrid" hidden>
                <article class="pwv-card">
                    <h3>PO Coverage (Material Level)</h3>
                    <div class="pwv-coverage">
                        <div class="pwv-bar-row">
                            <span>PO Quantity</span>
                            <div class="pwv-bar-track"><div class="pwv-bar is-po" id="pscBarPo" style="width:0%"></div></div>
                            <em id="pscBarPoLabel">0</em>
                        </div>
                        <div class="pwv-bar-row">
                            <span>BOM Requirement</span>
                            <div class="pwv-bar-track"><div class="pwv-bar is-bom" id="pscBarBom" style="width:0%"></div></div>
                            <em id="pscBarBomLabel">0</em>
                        </div>
                        <div class="pwv-shortage" id="pscShortageBox" hidden>
                            <strong>Shortage</strong>
                            <span id="pscShortageText">—</span>
                        </div>
                    </div>
                </article>
                <article class="pwv-card">
                    <h3>Validation Checks</h3>
                    <ul class="pwv-checks" id="pscChecks"></ul>
                </article>
            </div>
        </div>
    </div>

</section>

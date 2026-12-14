<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 03/09/2026
 * DESCRIPTION : SAP configuration
 */
/*
 * SAP OData — ZI_SaleOrderItems CDS view
 */
/*
 * Return the SAP configuration
 */

/*
 * DEVELOPEMET URL : 'http://APP-DEV.evolvclothing.com:8000/'
 * PRODUCTION URL : 'http://APP-PROD.evolvclothing.com:8000/'
*/

return [
    'enabled'          => true,
    'base_url'         => 'http://APP-PROD.evolvclothing.com:8000',
    // Dest/Linux has no DNS for this host; local Windows uses C:\Windows\System32\drivers\etc\hosts
    'resolve'          => [
        'APP-PROD.evolvclothing.com:8000:10.103.10.18',
        'app-prod.evolvclothing.com:8000:10.103.10.18',
    ],
    'service'          => '/sap/opu/odata/sap/ZI_SALEORDERITEMS_CDS/ZI_SaleOrderItems',
    'fabric_service'   => '/sap/opu/odata/sap/ZBUSINESS_API_SRV/FABRIC_UTILIZATIONSet',
    'trims_service'    => '/sap/opu/odata/sap/ZBUSINESS_API_SRV/TRIMS_UTILIZATIONSet',
    'production_service' => '/sap/opu/odata/sap/ZBUSINESS_API_SRV/ZPROD_NEWSet',
    'production_plants'  => ['P002', 'P003', 'P004'],
    // Live php-fpm has only 5 workers: few browser requests, each fetching a batch from SAP in parallel.
    // SAP slows down past ~8 parallel ZPROD_NEWSet calls (requests near the 60 s timeout), so keep batch x parallel <= 8.
    'production_concurrency' => 4,
    'production_empty_ttl'   => 1800,
    'production_batch_size'  => 4,
    'production_batch_parallel' => 2,
    'production_so_pattern'  => '/^\d{1,7}$/',
    'procurement_service' => '/sap/opu/odata/sap/ZBUSINESS_API_SRV/ProcurementDashboardSet',
    'purchase_order_service' => '/sap/opu/odata/sap/ZI_PURCHASEORDERAPI_HUB_CDS/ZI_PurchaseOrderAPI_HUB',
    'cost_service'           => '/sap/opu/odata/sap/ZCOST_SRV/ZCOSTHSet',
    'po_pdf_service'         => '/sap/opu/odata/sap/ZCOST_SRV/POPDFSet',
    'po_approval_service'    => '/sap/opu/odata/sap/ZCOST_SRV/POApprovalSet',
    /*
     * PO PDF + e-sign storage (local EVOL folder):
     *   {htdocs}/EVOL/uploads/po_esign/PO_New_Module/PO-{po}.pdf          (SAP original cache)
     *   {htdocs}/EVOL/uploads/po_esign/PO_New_Module/PO-{po}_signed.pdf   (after e-sign)
     * SAP POPDFSet is called only when no local file exists. Signed PDF is never overwritten by SAP.
     */
    'po_esign_storage' => [
        'path' => 'EVOL/uploads/po_esign/PO_New_Module',
        'use_date_folder' => false,
        'date_format' => 'Y-m-d',
    ],
    // Legacy key kept for older code paths; e-sign now uses po_esign_storage (local FS).
    'po_pdf_share' => [
        'unc' => '',
        'esign_date_format' => 'Y-m-d',
    ],
    // Quotation ↔ Sales Order hub (used by PO Costing Step 2)
    'quotation_service'      => '/sap/opu/odata/sap/ZI_QUOTATIONSALESORDER_HUB_CDS/ZI_QuotationSalesOrder_HUB',
    // Quotation & Costing combined CDS view (PO + Items + Quotation + SO + Fabric/Trim/Packing/Special)
    'quotation_costing_service' => '/sap/opu/odata/sap/Z_QUOTATIONZCOSTCOM_CDS/Z_QuotationZCostCom',
    // PO header pricing conditions (Other / Freight / MOQ / Screen / Bank) — SAP only
    'po_condition_service'      => '/sap/opu/odata/sap/Z_QUOTATIONZCOSTCOM_CDS/ZI_PO_CONDITION_HUB',
    // Reserved — IGST/SGST/CGST are not invented when ZI_PO_CONDITION_HUB returns 0
    'po_pdf_igst_rate'          => 0,
    /*
     * PO Material Group → ZCOST sheet for validation/mapping.
     * Fabric → Fabric only; Trims/Packing1/Labels → Trim sheet only.
     * Never map to invoice Packing (to_Packing) or Special/Others (to_Special).
     */
    'po_cost_section_map'    => [
        'FABRIC'   => ['Fabric'],
        'TRIM'     => ['Trim'],
        'TRIMS'    => ['Trim'],
        'ACCESSOR' => ['Trim'],
        'PACK'     => ['Trim'],
        'LABEL'    => ['Trim'],
        'LABELS'   => ['Trim'],
    ],
    /*
     * PO items with no zCOST costing line are never auto-matched — they show "Mapping Required".
     * po_cost_no_auto_desc  : words in PO material description / code (tooling, e.g. DIESET)
     * po_cost_no_auto_groups: whole PO material groups (empty by default)
     */
    'po_cost_no_auto_desc'   => ['DIESET', 'DIE SET'],
    'po_cost_no_auto_groups' => [],
    'username'         => 'APIUSER',
    'password'         => 'Api@321',
    'page_size'        => 500,
    'max_rows'         => 10000,
    // PO list is item-level CDS; one month can exceed 1k lines — allow a higher ceiling.
    'po_max_rows'      => 25000,
    // Unbounded costing list (range=all): hard caps so the API always returns JSON.
    'po_all_max_rows'  => 5000,
    'po_all_max_pos'   => 600,
    'timeout'          => 60,
    'cache_ttl'        => 0,
    'cache_version'    => 8,
    'currency'         => 'INR',
    'currency_symbol'  => '₹',
    'division_labels'  => [
        '10' => 'Apparel',
        '20' => 'Accessories',
    ],
    'status_labels'    => [
        'A' => 'Active',
        'B' => 'In Progress',
        'C' => 'Completed',
    ],
];
?>
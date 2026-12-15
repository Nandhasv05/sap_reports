<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 24/11/2026
 * DESCRIPTION : PO Sale Costing Validation routes
 *               Page: list → detail + PO Items aside
 */
/** @var Router $router */
sap_reports_require_module_controller('PoSaleCostingController');

/*
 * GET posalecosting — search PO number → validation detail + PO Items aside
 * Example : GET /posalecosting
 * Example : GET /posalecosting?po=1000028206
 *
 * SAP validate (on search):
 * Request URL : http://APP-PROD.evolvclothing.com:8000/sap/opu/odata/sap/Z_QUOTATIONZCOSTCOM_CDS/Z_QuotationZCostCom?$filter=PurchaseOrder%20eq%20%271000028206%27&$expand=to_Fabric,to_Trim,to_Packing,to_Special&$format=json
 * Request Payload : {"PurchaseOrder":"1000028206"}
 * Example : GET /purchase-order/validate?po=1000028206
*/
$router->get('posalecosting', [PoSaleCostingController::class, 'page']);
$router->get('po-sale-costing', [PoSaleCostingController::class, 'page']);

/*
 * GET posalecosting/data — optional list API (not used by search UI)
 * Example : GET /posalecosting/data?list=1&mat_cat=all&page=1
 */
$router->get('posalecosting/data', [PoSaleCostingController::class, 'reportData']);
$router->get('po-sale-costing/data', [PoSaleCostingController::class, 'reportData']);

/*
 * POST/GET posalecosting/validate-bulk — one HTTP call for many POs (list page)
 * Example : POST /posalecosting/validate-bulk  { "pos": ["4000008759","4000008757"], "mat_cat": "all" }
 */
$router->post('posalecosting/validate-bulk', [PoSaleCostingController::class, 'validateBulk']);
$router->get('posalecosting/validate-bulk', [PoSaleCostingController::class, 'validateBulk']);
$router->post('po-sale-costing/validate-bulk', [PoSaleCostingController::class, 'validateBulk']);
$router->get('po-sale-costing/validate-bulk', [PoSaleCostingController::class, 'validateBulk']);

/*
 * GET existing-view — Classic View list
 * GET existing-view/exiting?po=… — full-screen Exiting view for one PO
 */
$router->get('existing-view', [PoSaleCostingController::class, 'existingViewList']);
$router->get('existing-view/exiting', [PoSaleCostingController::class, 'existingViewExiting']);

/*
 * Mapping Required — save / remove / log (Classic View Exiting page)
 * Example : GET  /existing-view/manual-map-log?po=4000008361
 * Example : POST /existing-view/manual-map
 * Example : POST /existing-view/manual-map-delete
 */
$router->post('existing-view/manual-map', [PoSaleCostingController::class, 'existingViewManualMapSave']);
$router->post('existing-view/manual-map-delete', [PoSaleCostingController::class, 'existingViewManualMapDelete']);
$router->get('existing-view/manual-map-log', [PoSaleCostingController::class, 'existingViewManualMapLog']);
?>

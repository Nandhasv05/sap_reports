# Fix — SO Wise PO Value / SO Wise QTY wrong on Classic View → Exiting

**Date:** 11-Dec-2026
**Screen:** Classic View → Exiting view (`existing-view?po=…`)
**File changed:** `public/js/poSaleCosting/existing-view-table.js`
**Example PO:** 1000028473

---

## 1. Problem

The **SO Wise PO Value** column showed values far bigger than the PO PDF amount.

| PO Item | PDF Amount (correct) | UI SO Wise PO Value (before) |
|---|---|---|
| 50 (13.5) | 272.02 | 9,855.49 |
| 10 (14) | 621.76 | 8,874.21 |
| 20 (14.5) | 1,943.00 | 10,399.47 |
| 90 (SHK 15) | 7,283.44 | 25,544.51 |

**SO Wise QTY** was wrong in the same way (e.g. 471 for a PO line of 14 EA).

## 2. Root cause

The share of each SO line was calculated with two **different quantities**:

```
SO Wise PO Value = Total Value × Total Req.Qty ÷ Total SO QTY      (old)
                 = 272.02     × 471           ÷ 13 = 9,855.49     ✗
```

- **Total SO QTY** = Σ *Component Req. Qty (as per BOM)* of the SO lines for that PO item → **13**
- **Total Req.Qty** = *FG QTY (as per BOM)* × *CONSUMPTION* → FG_HEAD_QTY of the **whole style** (all sizes) → **471**

On size-split POs (one PO item per size), FG_HEAD_QTY is the garment qty of the whole style, while
Component Req. Qty is the qty for that one size. Dividing 471 by 13 multiplied the value ~36×.

## 3. Fix

The SO line share now uses the **same unit on both sides** — the line's own Component Req. Qty:

```
share            = Component Req. Qty (as per BOM) ÷ Total SO QTY
SO Wise PO Value = Total Value × share
SO Wise QTY      = min(PO QTY, Total SO QTY) × share
```

Example (PO 1000028473, item 50):

```
SO Wise PO Value = 272.02 × 13 ÷ 13 = 272.02   ✓ (PDF 272.02)
SO Wise QTY      = 13     × 13 ÷ 13 = 13       ✓
```

When one PO item is split across several SO lines, the shares add up to 1, so
**Σ SO Wise PO Value of a PO item = its PDF Amount** (NetPriceAmount).

### Code (`existing-view-table.js`)

```js
function soShare(reqBom, peerSoQty) {
    if (!(peerSoQty > 0) || !(reqBom > 0)) return 0;
    return reqBom / peerSoQty;
}
// SO Wise QTY
snapQty(Math.min(orderQty, peerSoQty) * soShare(reqBom, peerSoQty), 4);
// SO Wise PO Value
Number((totValue * soShare(reqBom, peerSoQty)).toFixed(2));
```

The formula popups (click a cell) were updated to the new formula:

- **SO Wise PO Value** → `Total Value × Component Req. Qty (as per BOM) ÷ Total SO QTY`
- **SO Wise QTY** → `min(PO QTY, Total SO QTY) × Component Req. Qty (as per BOM) ÷ Total SO QTY`

## 4. Verification

PO 1000028473 (11 items) — values from the PO PDF:

| PO Item | Comp. Req | Total SO | PDF Amount | SO Wise PO Value (after) |
|---|---|---|---|---|
| 50 | 13 | 13 | 272.02 | 272.02 |
| 10 | 33 | 33 | 621.76 | 621.76 |
| 20 | 88 | 88 | 1,943.00 | 1,943.00 |
| 30 | 135 | 135 | 2,937.52 | 2,937.52 |
| 60 | 92 | 92 | 2,012.00 | 2,012.00 |
| 40 | 110 | 110 | 2,393.15 | 2,393.15 |
| 70 | 55 | 55 | 1,049.22 | 1,049.22 |
| 80 | 206 | 206 | 4,041.44 | 4,041.44 |
| 90 | 347 | 347 | 7,283.44 | 7,283.44 |
| 100 | 267 | 267 | 5,533.00 | 5,533.00 |
| 110 | 342 | 342 | 7,221.07 | 7,221.07 |
| **Total** | | | **35,307.62** | **35,307.62** = PDF Sub Total |

## 5. Not changed (known)

- **Total Req.Qty** column itself still shows FG QTY (as per BOM) × CONSUMPTION (471 / 1,217 on this PO).
  It is no longer used for the SO-wise split. If it should show the per-size requirement instead, that is a
  separate change.
- **PO Sale Costing** page (`po-sale-costing.js`) has its own copy of the same SO-wise formula and was not
  touched in this fix.

## 6. How to check

1. Open Classic View → PO **1000028473** → Exiting view, press **Ctrl+F5**.
2. **SO Wise PO Value** per row = PDF **Amount INR** for that item; SUB-TOTAL = PDF Sub Total.
3. Click a SO Wise PO Value cell → popup shows `Total Value × Component Req. Qty ÷ Total SO QTY` with numbers.


## Update - SO Wise QTY no longer capped

- **Rule:** SO Wise QTY = PO QTY x Component Req. Qty / Total SO QTY. The earlier version used min(PO QTY, Total SO QTY), which hid the extra quantity on over-ordered POs.
- **Check against the Excel sheet:** PO QTY 7,080, Total SO QTY 6,808: 7,080 x 4,678 / 6,808 = 4,864.9001 and 7,080 x 2,130 / 6,808 = 2,215.0999. They add up to the full PO QTY of 7,080.
- **SO Wise PO Value:** unchanged (Total Value x Component Req. Qty / Total SO QTY), which equals SO Wise QTY x PO rate.
- **Files:** public/js/poSaleCosting/existing-view-table.js (Classic View) and public/js/poSaleCosting/po-sale-costing.js (PO Sale Costing Exiting view, BOM Details tab and cell popups).

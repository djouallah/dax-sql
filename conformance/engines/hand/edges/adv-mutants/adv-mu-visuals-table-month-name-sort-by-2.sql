-- 2023's sales of the blank brand (product 15's, and those of a product key no product has:
-- Product's blank row) per Month Name (grouped with its sort-by Month) and a total row: Sales
-- Amount and Margin % = (Sales Amount - Total Cost) / Sales Amount, blank when Sales Amount is
-- blank or 0
WITH f AS (
  SELECT d."Month Name", d.Month, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE d.Year = 2023 AND p.Brand IS NULL
), g AS (
  SELECT "Month Name", Month, grouping(Month) = 1 AS tot, SUM(amt) AS amount, SUM(cost) AS cost
  FROM f GROUP BY GROUPING SETS (("Month Name", Month), ())
)
SELECT "Month Name", Month, tot, amount,
  CASE WHEN coalesce(amount, 0) = 0 THEN NULL ELSE (amount - coalesce(cost, 0)) / amount END AS margin_pct
FROM g
WHERE amount IS NOT NULL
ORDER BY tot DESC, Month, "Month Name"

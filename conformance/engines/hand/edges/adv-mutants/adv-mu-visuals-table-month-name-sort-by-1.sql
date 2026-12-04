-- 2024 per Month Name (grouped with its sort-by Month) and a total row, under the YTD calculation
-- item: Sales Amount from January 1 to the row's last date (the month's end; the year's end on
-- the total), and Margin % = (Sales Amount - Total Cost) / Sales Amount over the same dates,
-- blank when Sales Amount is blank or 0
WITH f AS (
  SELECT d.Month, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
  WHERE d.Year = 2024
), rows_ AS (
  SELECT DISTINCT "Month Name", Month, false AS tot, Month AS upto FROM "Date" WHERE Year = 2024
  UNION ALL SELECT NULL, NULL, true, 12
), g AS (
  SELECT r."Month Name", r.Month, r.tot,
    (SELECT SUM(amt) FROM f WHERE f.Month <= r.upto) AS amount,
    (SELECT SUM(cost) FROM f WHERE f.Month <= r.upto) AS cost
  FROM rows_ AS r
)
SELECT "Month Name", Month, tot, amount,
  CASE WHEN coalesce(amount, 0) = 0 THEN NULL ELSE (amount - coalesce(cost, 0)) / amount END AS margin_pct
FROM g
WHERE amount IS NOT NULL
ORDER BY tot DESC, Month, "Month Name"

-- Year = 2024: Sales Amount by Quarter (rows) and Month Name/Month (columns) with totals both
-- ways; the column headers, then the body with each cell's column index (total column last)
WITH f AS (
  SELECT d.Quarter, d."Month Name" AS mn, d.Month, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
  WHERE d.Year = 2024
), core AS (
  SELECT Quarter, mn, Month, grouping(Quarter) = 1 AS rt, grouping(Month) = 1 AS ct, SUM(amt) AS amount
  FROM f GROUP BY CUBE (Quarter, (mn, Month))
  HAVING SUM(amt) IS NOT NULL
)
SELECT mn, Month, ct FROM core GROUP BY mn, Month, ct ORDER BY ct, Month, lower(mn);
WITH f AS (
  SELECT d.Quarter, d."Month Name" AS mn, d.Month, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
  WHERE d.Year = 2024
), core AS (
  SELECT Quarter, mn, Month, grouping(Quarter) = 1 AS rt, grouping(Month) = 1 AS ct, SUM(amt) AS amount
  FROM f GROUP BY CUBE (Quarter, (mn, Month))
  HAVING SUM(amt) IS NOT NULL
), sec AS (
  SELECT mn, Month, ct, row_number() OVER (ORDER BY ct, Month, lower(mn)) - 1 AS ix
  FROM (SELECT DISTINCT mn, Month, ct FROM core)
)
SELECT c.Quarter, c.rt, c.amount, sec.ix
FROM core AS c JOIN sec ON sec.ct = c.ct AND sec.Month IS NOT DISTINCT FROM c.Month AND sec.mn IS NOT DISTINCT FROM c.mn
ORDER BY c.rt DESC, lower(c.Quarter), sec.ix

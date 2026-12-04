-- Each fiscal year (and the Date table's blank row) with its month of highest sales, ties to the
-- earliest month; blank sales sort last.
WITH months AS (
  SELECT DISTINCT "Fiscal Year", "Year Month" FROM "Date"
  UNION ALL SELECT NULL, NULL),
s AS (
  SELECT d."Year Month", SUM(s."Quantity" * s."Net Price") AS amt
  FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY d."Year Month"),
r AS (
  SELECT m."Fiscal Year", m."Year Month", s.amt,
         ROW_NUMBER() OVER (PARTITION BY m."Fiscal Year" ORDER BY s.amt DESC NULLS LAST, m."Year Month" ASC NULLS FIRST) AS rn
  FROM months m LEFT JOIN s ON s."Year Month" = m."Year Month")
SELECT "Fiscal Year", "Year Month", amt FROM r WHERE rn = 1
ORDER BY "Fiscal Year" NULLS FIRST, "Year Month" NULLS FIRST

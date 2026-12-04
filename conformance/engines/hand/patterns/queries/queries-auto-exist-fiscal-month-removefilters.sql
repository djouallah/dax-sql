-- The filters on Fiscal Year (2022, 2025) and Month (7) are one filter of the Date table's existing
-- (fiscal year, month) pairs; removing Month leaves the fiscal years those pairs hold.
WITH f AS (SELECT DISTINCT "Fiscal Year" AS fy, Month AS m FROM "Date" WHERE "Fiscal Year" IN (2022, 2025) AND Month = 7),
s AS (SELECT d.*, x.Quantity * x."Net Price" AS amt FROM Sales x JOIN "Date" d ON d.Date = x."Order Date"),
y AS (SELECT DISTINCT d.Year FROM "Date" d JOIN f ON f.fy = d."Fiscal Year" AND f.m = d.Month)
SELECT * FROM (
  SELECT y.Year,
    (SELECT sum(amt) FROM s JOIN f ON f.fy = s."Fiscal Year" AND f.m = s.Month WHERE s.Year = y.Year) AS a,
    (SELECT sum(amt) FROM s WHERE s."Fiscal Year" IN (SELECT fy FROM f) AND s.Year = y.Year) AS b,
    (SELECT sum(amt) FROM s WHERE s."Fiscal Year" IN (SELECT fy FROM f)) AS c
  FROM y)
WHERE a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL
ORDER BY Year

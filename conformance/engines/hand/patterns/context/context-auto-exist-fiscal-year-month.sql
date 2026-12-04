-- Auto-exist: the two Date filters become the (fiscal year, month) pairs the Date table holds.
-- Removing the month leaves the fiscal years of those pairs. Category's blank row is a group too:
-- the list of fiscal years is not blank there.
WITH pairs AS (SELECT DISTINCT "Fiscal Year" AS fy, Month AS m FROM "Date" WHERE "Fiscal Year" IN (2024, 2025) AND Month = 3),
s AS (
  SELECT c.Category AS cat, d."Fiscal Year" AS fy, d.Month AS m, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
cats AS (SELECT DISTINCT Category AS cat FROM Category UNION ALL SELECT NULL),
lst AS (SELECT string_agg(DISTINCT fy::varchar, ',' ORDER BY fy::varchar) AS l FROM pairs)
SELECT cats.cat,
  (SELECT sum(amt) FROM s WHERE s.cat IS NOT DISTINCT FROM cats.cat AND (s.fy, s.m) IN (SELECT (fy, m) FROM pairs)),
  (SELECT sum(amt) FROM s WHERE s.cat IS NOT DISTINCT FROM cats.cat AND s.fy IN (SELECT fy FROM pairs)),
  lst.l
FROM cats, lst
ORDER BY cats.cat NULLS FIRST

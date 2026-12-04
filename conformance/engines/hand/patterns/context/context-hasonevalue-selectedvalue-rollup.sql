-- Every year of Date and its blank row (HASONEVALUE is not blank there); a year's row holds one year
-- and four quarters; the total holds several years.
WITH yrs AS (SELECT DISTINCT Year AS y FROM "Date" UNION ALL SELECT NULL),
s AS (SELECT d.Year AS y, sum(sa.Quantity * sa."Net Price") AS a FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date" GROUP BY d.Year),
q AS (SELECT Year AS y, CASE WHEN count(DISTINCT Quarter) = 1 THEN min(Quarter) END AS q FROM "Date" GROUP BY Year)
SELECT * FROM (
  SELECT yrs.y, false AS t, s.a, true, yrs.y, q.q FROM yrs LEFT JOIN s ON s.y = yrs.y LEFT JOIN q ON q.y = yrs.y
  UNION ALL
  SELECT NULL, true, (SELECT sum(a) FROM s), false, 0, (SELECT CASE WHEN count(DISTINCT Quarter) = 1 THEN min(Quarter) END FROM "Date"))
ORDER BY t, y NULLS FIRST

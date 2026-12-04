-- 'Date' is on the one side of relationships (Direct Lake): VALUES of its columns has the blank row.
-- Per fiscal year, the two months with the smallest sales (blank sales first), ties by month.
WITH fy AS (SELECT DISTINCT "Fiscal Year" AS fy FROM "Date" UNION ALL SELECT NULL),
m AS (SELECT DISTINCT "Fiscal Year" AS fy, "Year Month" AS ym FROM "Date" UNION ALL SELECT NULL, NULL),
s AS (SELECT d."Fiscal Year" AS fy, d."Year Month" AS ym, SUM(s."Quantity" * s."Net Price") AS amt
      FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY 1, 2),
r AS (SELECT m.fy, m.ym, s.amt,
             row_number() OVER (PARTITION BY m.fy ORDER BY s.amt ASC NULLS FIRST, m.ym ASC NULLS FIRST) AS rn
      FROM m LEFT JOIN s ON s.fy = m.fy AND s.ym = m.ym)
SELECT fy.fy, r.ym, r.amt
FROM fy JOIN r ON r.fy IS NOT DISTINCT FROM fy.fy
WHERE r.rn <= 2
ORDER BY fy.fy NULLS FIRST, r.ym NULLS FIRST

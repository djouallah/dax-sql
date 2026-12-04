-- the two years (VALUES with Date's blank row) of the largest total cost
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
s AS (SELECT d.Year, s.Quantity * s."Unit Cost" AS c FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"),
m AS (SELECT y.Year, (SELECT SUM(c) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year) AS m0 FROM y),
r AS (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Year ASC NULLS FIRST) AS rk FROM m)
SELECT Year, m0 FROM r WHERE rk <= 2

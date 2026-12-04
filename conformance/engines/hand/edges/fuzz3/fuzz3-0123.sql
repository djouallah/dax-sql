-- role Retail: only Retail customers and their sales. Per year (with Date's blank row): YoY % over
-- 1000 -> the largest quantity, else the big customers (sales over 1000); over 1 -> Share In Scope
-- (no product or brand in scope: 1); else the RANKX of AVERAGE (no context transition: every month the
-- same, rank 1) is under 10 -> the total quantity. Blank rows dropped; the lowest kept
WITH c AS (SELECT CustomerKey FROM Customer WHERE Segment = 'Retail'),
s AS (
  SELECT d.Year, s.CustomerKey AS ck, s.Quantity, s.Quantity * s."Unit Price" AS amt
  FROM Sales s JOIN c ON c.CustomerKey = s.CustomerKey LEFT JOIN "Date" d ON d."Date" = s."Order Date"
),
ys AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
x AS (
  SELECT y.Year,
    (SELECT SUM(amt) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year) AS cur,
    (SELECT SUM(amt) FROM s WHERE s.Year = y.Year - 1) AS py,
    (SELECT MAX(Quantity) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year) AS mq,
    (SELECT NULLIF(COUNT(*), 0) FROM (SELECT ck FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year GROUP BY ck HAVING SUM(amt) > 1000)) AS big,
    (SELECT SUM(Quantity) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year) AS tq
  FROM ys y
),
m AS (
  SELECT Year,
    CASE WHEN COALESCE(CASE WHEN COALESCE(CASE WHEN py IS NOT NULL AND py <> 0 THEN (cur - py) / py END, 0) > 1000 THEN mq ELSE big END, 0) > 1
         THEN 1 ELSE tq END AS m0
  FROM x
),
r AS (SELECT *, rank() OVER (ORDER BY m0 ASC) AS rk FROM m WHERE m0 IS NOT NULL)
SELECT Year, m0 FROM r WHERE rk = 1

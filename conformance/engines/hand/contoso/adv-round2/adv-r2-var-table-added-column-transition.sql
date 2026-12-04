-- Per year: quantity summed per customer, plus the sales of customers above 500 in the year; the quantity.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
     x AS (SELECT d.Year, s.CustomerKey, s.Qty, s.Amount FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
     pc AS (SELECT Year, CustomerKey, sum(Amount) AS a, sum(Qty) AS q FROM x GROUP BY ALL),
     r AS (SELECT y.Year,
             (SELECT sum(q) FROM pc WHERE pc.Year IS NOT DISTINCT FROM y.Year) AS q1,
             (SELECT sum(a) FROM pc WHERE pc.Year IS NOT DISTINCT FROM y.Year AND a > 500) AS big,
             (SELECT sum(Qty) FROM x WHERE x.Year IS NOT DISTINCT FROM y.Year) AS qty
           FROM years y)
SELECT Year, CASE WHEN q1 IS NULL AND big IS NULL THEN NULL ELSE coalesce(q1, 0) + coalesce(big, 0) END, qty
FROM r WHERE q1 IS NOT NULL OR big IS NOT NULL OR qty IS NOT NULL ORDER BY Year NULLS FIRST

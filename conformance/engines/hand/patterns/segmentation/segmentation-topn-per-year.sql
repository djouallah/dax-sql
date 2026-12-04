-- Per year (Date's blank row included): the three best customers (and Customer's blank row) by the
-- year's sales, ties kept (for the blank year every customer ties at blank).
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
c AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
cs AS (SELECT d.Year, x.CustomerKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date" GROUP BY ALL),
t AS (SELECT y.Year, c.Customer, sum(cs.s) AS s FROM y, c LEFT JOIN cs ON cs.Year IS NOT DISTINCT FROM y.Year AND cs.CustomerKey = c.CustomerKey GROUP BY ALL),
r AS (SELECT *, rank() OVER (PARTITION BY Year ORDER BY coalesce(s, 0) DESC) AS rk FROM t)
SELECT Year, Customer, s FROM r WHERE rk <= 3 ORDER BY Year NULLS FIRST, s DESC NULLS LAST, Customer COLLATE en_us NULLS FIRST

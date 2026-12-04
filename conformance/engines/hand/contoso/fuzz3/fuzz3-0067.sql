-- SUMMARIZE's groups filter with their Returns rows (the expanded table: their dates and products). [Quantity]: Sales
-- on those (date, product) pairs. m1: PARALLELPERIOD(-4 quarters) replaces the dates (the whole quarters of the group's
-- dates, a year back); the products stay.
WITH x AS (SELECT x.*, d."Year" FROM Returns x LEFT JOIN "Date" d ON d."Date" = x."Date"),
g AS (SELECT DISTINCT "Year" FROM x)
SELECT g."Year",
  (SELECT sum(s.Qty) FROM Sales s WHERE EXISTS (SELECT 1 FROM x WHERE x."Year" IS NOT DISTINCT FROM g."Year" AND x."Date" = s.OrderDate AND x.ProductKey = s.ProductKey)),
  (SELECT max(s.Amount) FROM Sales s
   WHERE s.ProductKey IN (SELECT ProductKey FROM x WHERE x."Year" IS NOT DISTINCT FROM g."Year")
     AND s.OrderDate IN (SELECT "Date" FROM "Date" dd WHERE EXISTS (SELECT 1 FROM x WHERE x."Year" IS NOT DISTINCT FROM g."Year"
        AND date_trunc('quarter', dd."Date") = date_trunc('quarter', x."Date") - INTERVAL 12 MONTH)))
FROM g

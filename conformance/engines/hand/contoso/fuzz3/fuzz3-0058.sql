-- SUMMARIZE's groups filter with their Returns rows (the expanded table: their dates and products): Sales on those
-- (date, product) pairs.
WITH x AS (SELECT x.*, d."Month", d."Year" FROM Returns x LEFT JOIN "Date" d ON d."Date" = x."Date"),
g AS (SELECT DISTINCT "Month", "Year" FROM x)
SELECT g."Month", g."Year", (SELECT max(s.Amount) FROM Sales s WHERE EXISTS (SELECT 1 FROM x
  WHERE x."Month" IS NOT DISTINCT FROM g."Month" AND x."Year" IS NOT DISTINCT FROM g."Year" AND x."Date" = s.OrderDate AND x.ProductKey = s.ProductKey)) FROM g

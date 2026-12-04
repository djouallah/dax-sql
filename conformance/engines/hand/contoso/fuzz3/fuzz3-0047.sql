WITH red AS (SELECT s.*, d."Year" FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate WHERE p.Color = 'Red'),
years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
sw AS (SELECT CASE WHEN coalesce((SELECT sum(Amount) FROM red), 0) > 100 THEN (SELECT count(*) FROM Sales)
                   WHEN coalesce((SELECT min(Qty) FROM Sales), 0) < 10 THEN (SELECT 1) ELSE (SELECT avg(ReturnQty) FROM Returns) END AS v)
SELECT (SELECT sum(Amount) FROM Sales),
  (SELECT NULLIF(count(*), 0) FROM years y WHERE coalesce((SELECT sum(Amount) FROM red WHERE red."Year" IS NOT DISTINCT FROM y."Year"), 0) > 1000),
  CASE WHEN (SELECT v FROM sw) IS NULL THEN 0 ELSE (SELECT sum(Target) FROM CityTarget) END

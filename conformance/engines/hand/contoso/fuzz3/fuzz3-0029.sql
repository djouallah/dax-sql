-- Both date ranges are empty (start after end): no sales there, so both measures are blank and SUMMARIZECOLUMNS has no row.
WITH p1 AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN DATE '2023-11-13' AND DATE '2023-02-04'),
p2 AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN DATE '2024-11-01' AND DATE '2024-10-26'),
k AS (SELECT DISTINCT CategoryKey, Category FROM Category),
f AS (SELECT s.*, p.CategoryKey FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE s.OrderDate IN (SELECT * FROM p2)),
v AS (SELECT k.Category,
             CASE WHEN coalesce((SELECT min(Amount) FROM f WHERE f.CategoryKey = k.CategoryKey), 0) > 1
                       AND (SELECT max(Amount) FROM f WHERE f.CategoryKey = k.CategoryKey) IS NOT NULL
                  THEN (SELECT sum(Target) FROM CityTarget)
                  ELSE (SELECT nullif(count(*), 0) FROM f WHERE f.CategoryKey = k.CategoryKey AND f.Amount > 100) END AS x FROM k),
r AS (SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT * FROM p1)) AS m0,
             (SELECT nullif(count(*), 0) FROM v WHERE coalesce(x, 0) > 1000) AS m1)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

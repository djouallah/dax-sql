-- Per year (with the Date table's blank row): all sales, the smallest quantity sold that year, the
-- year's orders over 100.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
     r AS (
  SELECT y."Year",
         (SELECT sum(Amount) FROM Sales) AS m0,
         (SELECT min(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" IS NOT DISTINCT FROM y."Year") AS m1,
         (SELECT NULLIF(count(*), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" IS NOT DISTINCT FROM y."Year" AND s.Amount > 100) AS m2
  FROM years y)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL

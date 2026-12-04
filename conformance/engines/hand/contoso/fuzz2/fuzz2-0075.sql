-- Per year (with the blank row), category Bikes: the sales by ship date when over 1000, else the
-- products sold, rounded; the largest line value of its prices.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
b AS (SELECT p.* FROM Product p JOIN Category k ON k.CategoryKey = p.CategoryKey WHERE k.Category IN ('Bikes')),
r AS (SELECT y."Year",
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate
          WHERE d."Year" = y."Year" AND s.ProductKey IN (SELECT ProductKey FROM b)) AS ship,
        (SELECT nullif(count(*), 0) FROM b WHERE (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
            WHERE d."Year" = y."Year" AND s.ProductKey = b.ProductKey) > 0) AS sold,
        (SELECT max(v) FROM (SELECT b.Price, sum(s.Qty * b.Price) AS v FROM Sales s JOIN b ON b.ProductKey = s.ProductKey
            JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = y."Year" GROUP BY b.Price)) AS m1
      FROM y),
k AS (SELECT "Year", round(CASE WHEN coalesce(ship, 0) > 1000 THEN ship ELSE sold END, 0) AS m0, m1 FROM r)
SELECT * FROM k WHERE m0 IS NOT NULL OR m1 IS NOT NULL

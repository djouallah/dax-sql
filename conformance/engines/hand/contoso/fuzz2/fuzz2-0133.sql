-- Per year (with the Date table's blank row), prices other than 20 (the blank row's kept):
-- m0 the customers by ship date over the year (ALLEXCEPT drops the price filter);
-- m1 the average sale of the year's orders at those prices, 0 when none; m2 the returns there.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     prods AS (SELECT ProductKey FROM Product WHERE coalesce(Price, 0) <> 20)
SELECT y.Year,
  (SELECT NULLIF(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN "Date" d ON d.Date = s.ShipDate
    WHERE d.Year = y.Year),
  coalesce((SELECT avg(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
             WHERE d.Year = y.Year AND s.ProductKey IN (SELECT ProductKey FROM prods)), 0),
  (SELECT NULLIF(count(*), 0) FROM Returns r JOIN "Date" d ON d.Date = r.Date
    WHERE d.Year = y.Year AND r.ProductKey IN (SELECT ProductKey FROM prods))
FROM years y

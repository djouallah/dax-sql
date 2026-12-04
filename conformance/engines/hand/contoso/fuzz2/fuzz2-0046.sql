-- Per month and product name (each with its blank row), customers outside Rome: the sales doubled
-- plus all sales (never blank, so every pair), rounded to 1.
WITH m AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
a AS (SELECT sum(Amount) AS t FROM Sales),
s AS (SELECT d."Month", p.Name, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
      JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
      WHERE c.City IS DISTINCT FROM 'Rome' GROUP BY d."Month", p.Name)
SELECT m."Month", n.Name, round(coalesce(s.v * 2, 0) + a.t, 1)
FROM m CROSS JOIN n CROSS JOIN a LEFT JOIN s ON s."Month" = m."Month" AND s.Name = n.Name

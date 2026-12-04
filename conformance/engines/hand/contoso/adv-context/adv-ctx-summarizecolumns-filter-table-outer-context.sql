-- The colors whose sales overall pass 1000 filter every city (with Customer's blank row).
WITH f AS (SELECT s.Amount, p.Color, c.City FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
colors AS (SELECT Color FROM (SELECT Color FROM Product UNION SELECT NULL) v
           WHERE coalesce((SELECT sum(Amount) FROM f WHERE f.Color IS NOT DISTINCT FROM v.Color), 0) > 1000),
cities AS (SELECT City FROM Customer UNION SELECT NULL),
g AS (SELECT ci.City,
        (SELECT sum(Amount) FROM f WHERE f.City IS NOT DISTINCT FROM ci.City AND f.Color IN (SELECT Color FROM colors)) AS sales,
        (SELECT nullif(count(*), 0) FROM colors) AS n
      FROM cities ci)
SELECT * FROM g WHERE sales IS NOT NULL OR n IS NOT NULL ORDER BY City NULLS FIRST

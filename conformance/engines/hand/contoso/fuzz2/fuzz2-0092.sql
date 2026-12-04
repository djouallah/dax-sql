-- Per color: the count of sales over 100.
WITH g AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
r AS (SELECT g.Color, (SELECT nullif(count(*), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                       WHERE p.Color = g.Color AND s.Amount > 100) AS m0 FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL

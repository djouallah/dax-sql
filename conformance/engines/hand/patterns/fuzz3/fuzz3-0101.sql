-- Color x product as Product holds them (with its blank row) x every country (with its blank row);
-- rows with a measure.
-- m0: the country's customers whose average order value of the product falls in a segment.
-- m1: the product's inventory rows (the customer does not reach Inventory).
WITH pr AS (SELECT ProductKey, Color, Product FROM Product UNION ALL SELECT NULL, NULL, NULL),
     co AS (SELECT Country FROM Customer UNION SELECT NULL),
     aov AS (SELECT s.ProductKey, c.Country, s.CustomerKey,
                    sum(s.Quantity * s."Net Price") / count(DISTINCT s."Order Number") AS v
             FROM Sales s JOIN Customer c USING (CustomerKey) GROUP BY ALL),
     m0 AS (SELECT ProductKey, Country, count(*) AS n FROM aov
            WHERE EXISTS (SELECT 1 FROM Segments g WHERE aov.v >= g."Min Sales" AND aov.v < g."Max Sales") GROUP BY ALL),
     m1 AS (SELECT ProductKey, count(*) AS n FROM Inventory GROUP BY 1),
     r AS (SELECT pr.Color, co.Country, pr.Product, m0.n AS a, m1.n AS b
           FROM pr CROSS JOIN co
           LEFT JOIN m0 ON m0.ProductKey = pr.ProductKey AND m0.Country IS NOT DISTINCT FROM co.Country
           LEFT JOIN m1 ON m1.ProductKey = pr.ProductKey)
SELECT * FROM r WHERE a IS NOT NULL OR b IS NOT NULL

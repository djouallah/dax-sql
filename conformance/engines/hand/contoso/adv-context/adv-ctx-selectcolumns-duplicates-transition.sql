-- Per Line: each sale line adds its product's sales; Per Product: each product once.
WITH pt AS (SELECT ProductKey, sum(Amount) AS a FROM Sales GROUP BY ProductKey)
SELECT (SELECT sum(pt.a) FROM Sales s JOIN pt USING (ProductKey)),
       (SELECT sum(a) FROM pt),
       (SELECT sum(Amount) FROM Sales)

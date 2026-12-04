-- Dates of all quarters shifted back one: per product name, its sales when it has returns there, else its largest sale.
WITH b AS (SELECT date_trunc('quarter', min("Date")) - INTERVAL 3 MONTH AS lo, date_trunc('quarter', max("Date")) AS hi FROM "Date"),
pp AS (SELECT d."Date" FROM "Date" d, b WHERE d."Date" >= b.lo AND d."Date" < b.hi),
n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
r AS (SELECT n.Name,
             CASE WHEN coalesce((SELECT max(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey
                                 WHERE p.Name = n.Name AND x."Date" IN (SELECT * FROM pp)), 0) > 0
                  THEN (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = n.Name AND s.OrderDate IN (SELECT * FROM pp))
                  ELSE (SELECT max(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = n.Name AND s.OrderDate IN (SELECT * FROM pp)) END AS m0
      FROM n)
SELECT * FROM r WHERE m0 IS NOT NULL

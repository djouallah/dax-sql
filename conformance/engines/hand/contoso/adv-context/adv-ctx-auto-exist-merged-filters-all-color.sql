-- The two filters become the existing (color, name) pairs; ALL(Color) leaves those pairs' names.
WITH pairs AS (SELECT * FROM Product WHERE Color IN ('Red', 'Black') AND Name IN ('Road Bike', 'Mountain Bike', 'Jersey', 'Cap')),
     names AS (SELECT * FROM Product WHERE Name IN (SELECT Name FROM pairs)),
     sp AS (SELECT s.ProductKey, s.Amount, c.Category FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey)),
     cats AS (SELECT Category FROM Category UNION ALL SELECT NULL),
     r AS (SELECT c.Category,
       (SELECT sum(Amount) FROM sp WHERE sp.Category IS NOT DISTINCT FROM c.Category AND ProductKey IN (SELECT ProductKey FROM pairs)) AS a,
       (SELECT sum(Amount) FROM sp WHERE sp.Category IS NOT DISTINCT FROM c.Category AND ProductKey IN (SELECT ProductKey FROM names)) AS b
     FROM cats c)
SELECT * FROM r WHERE a IS NOT NULL OR b IS NOT NULL ORDER BY Category NULLS FIRST

-- Per product name (with the Product blank row): last year's sales (2024's dates moved to 2023) and
-- its sales when it is red (the name filter kept, the color replaced).
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
     r AS (
  SELECT n.Name,
    (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
      WHERE p.Name = n.Name AND d."Year" = (SELECT max("Year") FROM "Date") - 1) AS m0,
    (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = n.Name AND p.Color = 'Red') AS m1
  FROM names n)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

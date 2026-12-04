-- One row: last year's sales (2024's dates moved to 2023), the quantity, and the names whose smallest
-- amount over an empty date range (start after end) passes 100: none, blank.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL)
SELECT
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = (SELECT max("Year") FROM "Date") - 1),
  (SELECT sum(Qty) FROM Sales),
  (SELECT NULLIF(count(*), 0) FROM names n
    WHERE (SELECT min(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            WHERE p.Name = n.Name AND s.OrderDate BETWEEN DATE '2023-05-24' AND DATE '2023-05-05') > 100)

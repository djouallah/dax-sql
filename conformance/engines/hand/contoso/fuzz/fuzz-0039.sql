-- Per city (blank row included), every product name but Jersey (the blank name's kept):
-- m0 = all sales when the city sold in February or has sales this year up to February's end, else 0;
-- m1 = 0 when its line value this year is blank, else its sales of the year before.
WITH c AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
yr AS (SELECT max("Date") AS last FROM "Date"),
feb AS (SELECT max("Date") AS last FROM "Date" WHERE Month = 2),
f AS (SELECT cu.City, d.Month, s.OrderDate, s.Amount, s.Qty * p.Price AS lv FROM Sales s
      JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN "Date" d ON d."Date" = s.OrderDate WHERE p.Name <> 'Jersey'),
r AS (
  SELECT c.City,
         greatest((SELECT sum(Amount) FROM f, feb WHERE f.City = c.City AND f.OrderDate BETWEEN date_trunc('year', feb.last) AND feb.last),
                  (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Month = 2)) AS t0,
         (SELECT sum(lv) FROM f, yr WHERE f.City = c.City AND f.OrderDate BETWEEN date_trunc('year', yr.last) AND yr.last) AS t1,
         (SELECT sum(Amount) FROM f WHERE f.City = c.City
          AND f.OrderDate IN (SELECT d."Date" FROM "Date" d WHERE d."Date" + INTERVAL 1 YEAR IN (SELECT "Date" FROM "Date"))) AS py
  FROM c)
SELECT City,
       CASE WHEN t0 IS NULL THEN 0 ELSE (SELECT sum(Amount) FROM Sales) END,
       CASE WHEN t1 IS NULL THEN 0 ELSE py END
FROM r

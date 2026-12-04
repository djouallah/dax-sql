-- The brands of the red products, with their 2024 sales; the LOOKUPVALUEs see the whole tables:
-- the brand of the red products ("several" when more than one), the red Fabrikam product ("none"
-- when there is none), product 45, and the year of order 1's first line.
WITH b AS (SELECT DISTINCT Brand FROM Product WHERE Color = 'Red'),
rb AS (SELECT CASE WHEN count(DISTINCT Brand) = 1 THEN min(Brand) WHEN count(DISTINCT Brand) > 1 THEN 'several' END AS v FROM Product WHERE Color = 'Red'),
rf AS (SELECT CASE WHEN count(DISTINCT Product) = 0 THEN 'none' WHEN count(DISTINCT Product) = 1 THEN min(Product) END AS v
       FROM Product WHERE Color = 'Red' AND Brand = 'Fabrikam'),
p45 AS (SELECT min(Product) AS v FROM Product WHERE ProductKey = 45),
y1 AS (SELECT min(d.Year) AS v FROM "Date" d WHERE d.Date = (SELECT min("Order Date") FROM Sales WHERE "Order Number" = 1 AND "Line Number" = 1))
SELECT b.Brand,
  (SELECT sum(x.Quantity * x."Net Price") FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d.Date = x."Order Date"
     WHERE p.Brand = b.Brand AND p.Color = 'Red' AND d.Year = 2024),
  b.Brand, rb.v, rf.v, p45.v, y1.v
FROM b, rb, rf, p45, y1
ORDER BY b.Brand

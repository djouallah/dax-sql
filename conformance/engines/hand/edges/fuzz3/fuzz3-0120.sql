-- by color, brand not Contoso (a blank brand, and the blank row of unmatched product keys, kept):
-- m0 the distinct customers (a blank customer key counted once), m1 the quantity over the Date
-- table's dates shifted back 4 months (PARALLELPERIOD of the whole calendar), one color averaged = its sum
WITH b AS (
  SELECT date_trunc('month', MIN("Date")) - INTERVAL 4 MONTH AS lo,
         date_trunc('month', MAX("Date")) - INTERVAL 3 MONTH AS hi
  FROM "Date"
),
pp AS (SELECT d."Date" FROM "Date" d, b WHERE d."Date" >= b.lo AND d."Date" < b.hi),
s AS (
  SELECT p.Color, s.CustomerKey, s.Quantity, s."Order Date"
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE p.Brand IS DISTINCT FROM 'Contoso'
),
g AS (
  SELECT Color,
         COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS m0,
         SUM(CASE WHEN "Order Date" IN (SELECT "Date" FROM pp) THEN Quantity END) AS m1
  FROM s GROUP BY Color
)
SELECT Color, m0, m1 FROM g WHERE m0 IS NOT NULL OR m1 IS NOT NULL

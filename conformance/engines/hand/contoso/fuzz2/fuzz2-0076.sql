-- Per city (with the blank row) and product price and color (with the blank row): the sales count
-- over the absolute average quantity; the returns (0 when none; Customer does not reach Returns)
-- over the product count; the best customer's sales up to 2024-10-30, rounded to 1.
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
g AS (SELECT DISTINCT Price, Color FROM Product UNION ALL SELECT NULL, NULL),
f AS (SELECT cu.City, cu.Customer, p.Price, p.Color, s.* FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
      JOIN Product p ON p.ProductKey = s.ProductKey),
r AS (SELECT c.City, g.Price, g.Color,
        (SELECT nullif(count(*), 0) FROM f WHERE f.City = c.City AND f.Price = g.Price AND f.Color = g.Color) AS cnt,
        (SELECT abs(avg(f.Qty)) FROM f WHERE f.City = c.City AND f.Price = g.Price AND f.Color = g.Color) AS aq,
        (SELECT CASE WHEN count(*) = 0 THEN 0 ELSE sum(x.ReturnQty) END FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey
          WHERE p.Price = g.Price AND p.Color = g.Color) AS ret,
        (SELECT nullif(count(*), 0) FROM Product p WHERE p.Price = g.Price AND p.Color = g.Color) AS pc,
        (SELECT round(max(a), 1) FROM (SELECT f.Customer, sum(f.Amount) AS a FROM f
           WHERE f.City = c.City AND f.Price = g.Price AND f.Color = g.Color
             AND f.OrderDate BETWEEN DATE '1999-01-01' AND DATE '2024-10-30' GROUP BY f.Customer)) AS m2
      FROM c, g),
k AS (SELECT City, Price, Color,
        CASE WHEN aq <> 0 THEN cnt / aq END AS m0,
        CASE WHEN abs(pc) <> 0 THEN ret / abs(pc) END AS m1, m2 FROM r)
SELECT * FROM k WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL

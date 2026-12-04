-- Per city (blank row included): the rank among product names (blank row included) of
-- IF(red sales > 0, best customer's sales, smallest return) - sales by ship date; the 4 lowest ranks.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
f AS (SELECT c.City, c.Customer, p.Name, p.Color, s.Amount FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
      JOIN Product p ON p.ProductKey = s.ProductKey),
cn AS (
  SELECT c.City, n.Name, false AS whole,
    (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Name = n.Name AND f.Color = 'Red') AS red,
    (SELECT max(t) FROM (SELECT sum(Amount) AS t FROM f WHERE f.City = c.City AND f.Name = n.Name GROUP BY f.Customer)) AS best,
    (SELECT min(ReturnQty) FROM Returns) AS ret,
    (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Name = n.Name) AS ship
  FROM cities c, names n
  UNION ALL
  SELECT c.City, NULL, true,
    (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Color = 'Red'),
    (SELECT max(t) FROM (SELECT sum(Amount) AS t FROM f WHERE f.City = c.City GROUP BY f.Customer)),
    (SELECT min(ReturnQty) FROM Returns),
    (SELECT sum(Amount) FROM f WHERE f.City = c.City)
  FROM cities c),
v AS (
  SELECT City, Name, whole, CASE WHEN coalesce(red, 0) > 0 THEN best ELSE ret END AS a, round(ship, 2) AS b FROM cn),
w AS (SELECT City, Name, whole, CASE WHEN a IS NULL AND b IS NULL THEN NULL ELSE coalesce(a, 0) - coalesce(b, 0) END AS x FROM v),
r AS (
  SELECT o.City, 1 + (SELECT count(*) FROM w i WHERE NOT i.whole AND i.City IS NOT DISTINCT FROM o.City AND coalesce(i.x, 0) > coalesce(o.x, 0)) AS m0
  FROM w o WHERE o.whole)
SELECT City, m0 FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 4

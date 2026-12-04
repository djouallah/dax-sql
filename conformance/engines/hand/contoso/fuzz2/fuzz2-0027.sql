-- Per city and product name (blank rows included): the name's share of the city's sales, rounded;
-- the name's smallest return; HASONEVALUE(Quarter) false so the IF is blank and m2 is 0 everywhere.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
f AS (SELECT c.City, p.Name, s.Amount FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey),
r AS (
  SELECT c.City, n.Name,
    (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Name = n.Name) AS num,
    (SELECT sum(Amount) FROM f WHERE f.City = c.City) AS den,
    (SELECT min(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey WHERE p.Name = n.Name) AS m1
  FROM cities c, names n)
SELECT City, Name, round(CASE WHEN coalesce(den, 0) <> 0 THEN num / den END, 1), m1,
  CASE WHEN (SELECT count(DISTINCT Quarter) FROM "Date") = 1 THEN NULL ELSE 0 END
FROM r

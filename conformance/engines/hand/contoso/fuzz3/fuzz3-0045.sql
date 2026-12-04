-- Role RedOnly (Product[Color] = "Red"): per city (blank row included), the returns of red products' average
-- times [Returned] (the selected color is Red, not Black) -- Customer does not reach Returns -- and the distinct red prices.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
rp AS (SELECT * FROM Product WHERE Color = 'Red'),
rr AS (SELECT x.* FROM Returns x JOIN rp ON rp.ProductKey = x.ProductKey),
sel AS (SELECT CASE WHEN count(DISTINCT Color) = 1 THEN min(Color) END AS c FROM rp),
rs AS (SELECT s.* FROM Sales s JOIN rp ON rp.ProductKey = s.ProductKey)
SELECT c.City,
  (SELECT avg(ReturnQty) FROM rr) * CASE WHEN (SELECT c FROM sel) = 'Black' THEN (SELECT avg(Amount) FROM rs) ELSE (SELECT sum(ReturnQty) FROM rr) END,
  (SELECT count(DISTINCT Price) FROM rp)
FROM cities c

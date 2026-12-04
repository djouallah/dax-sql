-- Sales per country of the brands whose total sales pass 100000.
WITH sa AS (
  SELECT cu.Country, p.Brand, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Customer cu ON cu.CustomerKey = s.CustomerKey),
big AS (SELECT Brand FROM sa GROUP BY Brand HAVING sum(amt) > 100000)
SELECT Country, sum(amt) FROM sa WHERE Brand IN (SELECT Brand FROM big)
GROUP BY Country ORDER BY Country COLLATE en_us

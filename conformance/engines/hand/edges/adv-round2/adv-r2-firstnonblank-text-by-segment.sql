-- by Customer[Segment] (Customer's blank row, for sales of unknown customers, in the blank segment):
-- the first and last customer name (a blank name is not one), in text order, whose sales are not
-- blank, and those sales
WITH cu AS (SELECT CustomerKey, Customer, Segment FROM Customer UNION ALL SELECT NULL, NULL, NULL),
f AS (
  SELECT c.CustomerKey AS ck, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey),
n AS (  -- per segment and name: the sales
  SELECT cu.Segment, cu.Customer, SUM(f.amt) AS sa
  FROM cu JOIN f ON f.ck IS NOT DISTINCT FROM cu.CustomerKey
  GROUP BY ALL),
o AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY Segment ORDER BY Customer COLLATE en_us NULLS FIRST) AS a,
            ROW_NUMBER() OVER (PARTITION BY Segment ORDER BY Customer COLLATE en_us DESC NULLS LAST) AS z
  FROM n WHERE sa IS NOT NULL AND Customer IS NOT NULL),
g AS (SELECT DISTINCT Segment FROM cu)
SELECT g.Segment, fi.Customer AS first, la.Customer, fi.sa, la.sa
FROM g JOIN o fi ON fi.Segment IS NOT DISTINCT FROM g.Segment AND fi.a = 1
JOIN o la ON la.Segment IS NOT DISTINCT FROM g.Segment AND la.z = 1
ORDER BY g.Segment COLLATE en_us NULLS FIRST, first COLLATE en_us NULLS FIRST

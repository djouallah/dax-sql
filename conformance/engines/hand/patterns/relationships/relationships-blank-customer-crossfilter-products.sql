-- The blank Customer row selects the sales whose customer is missing from Customer; CROSSFILTER
-- BOTH carries them to Product: the products they name, and the blank product for those whose
-- product is missing.
WITH f AS (
  SELECT s.*, p.ProductKey AS pk, p.Product
  FROM Sales s LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE cu.CustomerKey IS NULL)
SELECT pk, any_value(Product), COUNT(*), SUM(Quantity)
FROM f GROUP BY pk ORDER BY pk NULLS FIRST

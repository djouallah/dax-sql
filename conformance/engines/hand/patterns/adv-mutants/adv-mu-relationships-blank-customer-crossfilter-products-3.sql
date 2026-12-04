-- only the sales of a customer with a blank country (the blank row for unmatched keys, or a stored
-- blank country) are visible; through the sales both ways, the products of those sales
WITH s AS (
  SELECT s.* FROM Sales s LEFT JOIN Customer k ON k.CustomerKey = s.CustomerKey
  WHERE k.CustomerKey IS NULL OR coalesce(k.Country, '') = ''
)
SELECT p.ProductKey, p.Product, count(*), SUM(s.Quantity)
FROM s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY ALL ORDER BY p.ProductKey

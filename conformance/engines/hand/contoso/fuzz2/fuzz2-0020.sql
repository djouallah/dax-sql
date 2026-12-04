-- Second quarter: per color, the fewest products sold (of that color, with sales) by one customer.
SELECT p.Color, min(n) FROM (
  SELECT p.Color, s.CustomerKey, count(DISTINCT p.ProductKey) AS n FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Quarter = 2 GROUP BY p.Color, s.CustomerKey HAVING sum(s.Amount) > 0) p
GROUP BY p.Color

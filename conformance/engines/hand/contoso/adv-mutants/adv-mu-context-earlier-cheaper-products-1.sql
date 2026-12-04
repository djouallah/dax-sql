-- Per product: products of the same color and a lower price; the trap compares each price with itself.
SELECT p.ProductKey, p.Color,
  nullif((SELECT count(*) FROM Product o WHERE o.Color = p.Color AND o.Price < p.Price), 0),
  nullif((SELECT count(*) FROM (SELECT Price FROM Product UNION ALL SELECT NULL) o WHERE coalesce(o.Price, 0) < coalesce(o.Price, 0)), 0)
FROM Product p ORDER BY p.ProductKey

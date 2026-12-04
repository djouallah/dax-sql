-- products whose Code is the text "42", "007" or "1e3": sales, quantity or 0 (never blank, so every
-- picked product is there)
SELECT p.Code, p.Product,
  (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s WHERE s.ProductKey = p.ProductKey) AS amt,
  coalesce((SELECT SUM(s.Quantity) FROM Sales AS s WHERE s.ProductKey = p.ProductKey), 0) AS qty
FROM (SELECT DISTINCT Code, Product, ProductKey FROM Product WHERE lower(Code) IN ('42', '007', '1e3')) AS p
ORDER BY Code COLLATE en_us NULLS FIRST, Product COLLATE en_us NULLS FIRST

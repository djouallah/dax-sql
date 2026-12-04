-- Each product key of Sales: its price, its category through Product; names compared case-insensitively.
WITH k AS (SELECT DISTINCT ProductKey FROM Sales)
SELECT k.ProductKey,
  (SELECT max(Price) FROM Product p WHERE p.ProductKey = k.ProductKey),
  (SELECT max(c.Category) FROM Category c WHERE c.CategoryKey = (SELECT max(CategoryKey) FROM Product p WHERE p.ProductKey = k.ProductKey)),
  (SELECT max(Price) FROM Product WHERE lower(Name) = lower('Cap ')),
  (SELECT max(Price) FROM Product WHERE lower(Name) = lower('CAP'))
FROM k ORDER BY k.ProductKey

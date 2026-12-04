-- Products Glove C and Jersey D, dates not Tuesday. m0 = SUMX over the currencies with sales of
-- MIN(Inventory[On Hand]) (no context transition: the product's and the dates' filter only), so the
-- number of currencies times that minimum; blank when there are no sales.
WITH p AS (
  SELECT p.ProductKey, p.Product, p.Brand, sc.Subcategory
  FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  WHERE p.Product IN ('Glove C', 'Jersey D')
),
days AS (SELECT "Date" FROM "Date" WHERE "Day Name" IS DISTINCT FROM 'Tuesday')
SELECT p.Product, p.Brand, p.Subcategory,
  count(DISTINCT c.Currency) * (SELECT min(i."On Hand") FROM Inventory i
    JOIN Product p2 ON p2.ProductKey = i.ProductKey
    WHERE p2.Product = p.Product AND p2.Brand = p.Brand AND i."Date" IN (SELECT "Date" FROM days)) AS m0
FROM p
JOIN Sales s ON s.ProductKey = p.ProductKey AND s."Order Date" IN (SELECT "Date" FROM days)
JOIN Currency c ON c.CurrencyCode = s.CurrencyCode
GROUP BY p.Product, p.Brand, p.Subcategory

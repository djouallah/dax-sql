-- Every product with its subcategory: its unit price (average over the product), and its 2024 sales
-- and quantity (blank when none); the price keeps every product.
WITH f AS (
  SELECT s.ProductKey AS pk, s.Quantity AS q, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."Year" = 2024
)
SELECT p.Product, sc.Subcategory, AVG(p."Unit Price"),
       (SELECT SUM(amt) FROM f JOIN Product x ON x.ProductKey = f.pk WHERE x.Product = p.Product),
       (SELECT SUM(q) FROM f JOIN Product x ON x.ProductKey = f.pk WHERE x.Product = p.Product)
FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
GROUP BY p.Product, sc.Subcategory
ORDER BY p.Product, sc.Subcategory

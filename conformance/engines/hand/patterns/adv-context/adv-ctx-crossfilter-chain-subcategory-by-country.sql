-- Customer keys 1, 2, 3 and 0. Plain: Subcategory
-- is not reached. One: Sales->Product both ways reaches Product, not Subcategory. Two: the
-- subcategories of the customer's products.
WITH c AS (SELECT CustomerKey, Customer FROM Customer WHERE CustomerKey IN (1, 2, 3, 0))
SELECT c.Customer,
  (SELECT count(*) FROM Subcategory),
  (SELECT count(*) FROM Subcategory),
  (SELECT NULLIF(count(DISTINCT p.SubcategoryKey), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE s.CustomerKey = c.CustomerKey)
FROM c
ORDER BY c.Customer NULLS FIRST

-- Role Bikes: Category = Bikes (its blank row not kept) filters Subcategory, Product and Sales:
-- category values, product rows, bike lines, bike lines of product 999, of customer 0, and of a
-- customer with a blank name or missing from Customer.
WITH bp AS (
  SELECT p.ProductKey FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category cat ON cat.CategoryKey = sc.CategoryKey WHERE cat.Category = 'Bikes'),
bs AS (SELECT s.* FROM Sales s WHERE s.ProductKey IN (SELECT ProductKey FROM bp))
SELECT
  (SELECT count(DISTINCT Category) FROM Category WHERE Category = 'Bikes'),
  (SELECT count(*) FROM bp),
  (SELECT NULLIF(count(*), 0) FROM bs),
  (SELECT NULLIF(count(*), 0) FROM bs WHERE ProductKey = 999),
  (SELECT NULLIF(count(*), 0) FROM bs WHERE CustomerKey = 0),
  (SELECT NULLIF(count(*), 0) FROM bs LEFT JOIN Customer c ON c.CustomerKey = bs.CustomerKey WHERE c.Customer IS NULL OR c.Customer = '')

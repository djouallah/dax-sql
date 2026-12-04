-- Role France: sales by category and the grand total, and each one's share of the French total.
WITH s AS (
  SELECT c.Category, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE k.Country = 'France'),
g AS (SELECT Category, false AS gt, sum(amt) AS amt FROM s GROUP BY Category UNION ALL SELECT NULL, true, sum(amt) FROM s)
SELECT Category, gt, amt, amt / (SELECT sum(amt) FROM s) FROM g ORDER BY gt DESC, Category

-- Bikes role: only bike products and their sales. Per product with sales: its sales, the share of
-- the products selling at least as much in the total, and the class (A to 70%, B to 90%, C)
WITH p AS (
  SELECT p.* FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey WHERE c.Category = 'Bikes'
),
s AS (
  SELECT p.Product, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s."Order Date"
  GROUP BY ALL
),
c AS (SELECT Product, amt, (SELECT SUM(amt) FROM s x WHERE x.amt >= s.amt) / (SELECT SUM(amt) FROM s) AS pct FROM s)
SELECT Product, amt, pct, CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END
FROM c ORDER BY amt DESC, Product

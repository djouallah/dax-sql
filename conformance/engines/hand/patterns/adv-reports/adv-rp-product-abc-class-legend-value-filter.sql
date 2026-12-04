-- Accessories and Clothing: products whose ABC class is A (cumulative % of sales over the picked
-- products, ranked by sales, at most 0.7), then their sales and the cumulative % over the A products
-- only (the value filter is part of what ALLSELECTED restores).
WITH ps AS (
  SELECT p.Product AS prod, SUM(s.Quantity * s."Net Price") AS amt
  FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  LEFT JOIN Sales s ON s.ProductKey = p.ProductKey
  WHERE c.Category IN ('Accessories', 'Clothing')
  GROUP BY p.Product
), cls AS (
  SELECT a.prod, a.amt,
         (SELECT SUM(b.amt) FROM ps b WHERE b.amt >= a.amt) / (SELECT SUM(amt) FROM ps) AS pct
  FROM ps a WHERE a.amt IS NOT NULL
), keep AS (SELECT prod, amt FROM cls WHERE pct <= 0.7)
SELECT a.prod, a.amt, (SELECT SUM(b.amt) FROM keep b WHERE b.amt >= a.amt) / (SELECT SUM(amt) FROM keep) AS pct
FROM keep a ORDER BY a.amt DESC, a.prod

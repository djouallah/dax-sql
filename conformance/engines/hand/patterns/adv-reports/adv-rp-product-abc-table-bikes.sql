-- Bikes: per product (and a total) the sales, the cumulative % of sales over the Bikes products with
-- at least the product's sales, and the class (A up to 0.7, B up to 0.9, else C); none on the total.
WITH ps AS (
  SELECT p.Product AS prod, SUM(s.Quantity * s."Net Price") AS amt
  FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  LEFT JOIN Sales s ON s.ProductKey = p.ProductKey
  WHERE c.Category = 'Bikes'
  GROUP BY p.Product
), cls AS (
  SELECT a.prod, FALSE AS rt, a.amt,
         (SELECT SUM(b.amt) FROM ps b WHERE b.amt >= a.amt) / (SELECT SUM(amt) FROM ps) AS pct
  FROM ps a WHERE a.amt IS NOT NULL
)
SELECT prod, rt, amt, pct, CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END FROM cls
UNION ALL SELECT NULL, TRUE, SUM(amt), NULL, NULL FROM ps HAVING SUM(amt) IS NOT NULL
ORDER BY rt DESC, amt DESC, prod

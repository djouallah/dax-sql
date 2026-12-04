-- Products kept by the Category and Color filters; Share of Parent at a subcategory divides by the
-- filtered total (REMOVEFILTERS of Subcategory keeps them), ALLSELECTED(Product) gives the same total
WITH p AS (SELECT * FROM Product WHERE lower(Category) IN ('bikes', 'accessories') AND lower(Color) IN ('red', 'black', 'white')),
f AS (SELECT p.Subcategory, s.Amount FROM Sales s JOIN p USING (ProductKey)),
t AS (SELECT SUM(Amount) AS tot FROM f),
g AS (SELECT Subcategory, grouping(Subcategory) = 1 AS ts, SUM(Amount) AS sales FROM f GROUP BY ROLLUP (Subcategory))
SELECT Subcategory, ts, sales,
  CASE WHEN ts THEN 1 ELSE sales / NULLIF(tot, 0) END AS share,
  sales / NULLIF(tot, 0) AS share_selected
FROM g, t
WHERE sales IS NOT NULL OR ts
ORDER BY ts DESC, Subcategory IS NOT NULL, lower(Subcategory)

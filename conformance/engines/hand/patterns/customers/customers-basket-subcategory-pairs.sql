-- Pairs of subcategories (first < second) and the orders holding both.
WITH os AS (
  SELECT DISTINCT s."Order Number" AS o, sc.Subcategory
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey)
SELECT a.Subcategory, b.Subcategory, count(DISTINCT a.o)
FROM os a JOIN os b ON a.o = b.o AND lower(a.Subcategory) < lower(b.Subcategory)
GROUP BY a.Subcategory, b.Subcategory

-- Each category (the blank row too): its subcategories, products, sales lines and budget rows.
WITH cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
sc AS (SELECT * FROM Subcategory), p AS (SELECT p.*, sc.CategoryKey FROM Product p JOIN Subcategory sc USING (SubcategoryKey)),
s AS (SELECT p.CategoryKey FROM Sales JOIN p USING (ProductKey))
SELECT cat.Category,
  (SELECT NULLIF(count(*), 0) FROM sc WHERE sc.CategoryKey = cat.CategoryKey),
  (SELECT NULLIF(count(*), 0) FROM p WHERE p.CategoryKey = cat.CategoryKey),
  (SELECT NULLIF(count(*), 0) FROM s WHERE s.CategoryKey = cat.CategoryKey),
  (SELECT NULLIF(count(*), 0) FROM Budget b WHERE b.CategoryKey = cat.CategoryKey)
FROM cat ORDER BY cat.Category NULLS FIRST

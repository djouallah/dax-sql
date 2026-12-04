-- Per (Month, Category) in Sales: when the category holds one subcategory, the categories whose
-- orders also holding bikes (in the month) number over 100; else blank; COALESCE to 0.
WITH s AS (SELECT d.Month, c.CategoryKey, c.Category, s."Order Number" FROM Sales s
  JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey),
k AS (SELECT DISTINCT Month, CategoryKey, Category FROM s),
basket AS (SELECT k.Month, k.CategoryKey,
  (SELECT count(DISTINCT x."Order Number") FROM s x WHERE x.Month = k.Month AND x.CategoryKey = k.CategoryKey
     AND x."Order Number" IN (SELECT y."Order Number" FROM s y WHERE y.Month = k.Month AND y.Category = 'Bikes')) AS n
  FROM k)
SELECT k.Month, k.Category,
  coalesce(CASE WHEN (SELECT count(*) FROM Subcategory sc WHERE sc.CategoryKey = k.CategoryKey) = 1
                THEN CASE WHEN b.n > 100 THEN 1 END END, 0)
FROM k JOIN basket b ON b.Month = k.Month AND b.CategoryKey = k.CategoryKey

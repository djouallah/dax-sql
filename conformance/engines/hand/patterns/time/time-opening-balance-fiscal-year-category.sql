-- By fiscal year (6/30) and category: stock on the day before the fiscal year opens (none before the
-- Date table), and stock on the fiscal year's last date in the Date table.
WITH fy AS (SELECT "Fiscal Year" AS f, max("Date") AS last FROM "Date" GROUP BY 1),
inv AS (SELECT i."Date" AS dt, sc.CategoryKey AS ck, i."On Hand" AS q
        FROM Inventory i JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)),
g AS (SELECT fy.f, c.Category,
  (SELECT sum(q) FROM inv WHERE inv.ck = c.CategoryKey AND inv.dt = make_date(fy.f - 1, 6, 30)
     AND inv.dt IN (SELECT "Date" FROM "Date")) AS opening,
  (SELECT sum(q) FROM inv WHERE inv.ck = c.CategoryKey AND inv.dt = fy.last) AS closing
  FROM fy CROSS JOIN Category c)
SELECT * FROM g WHERE opening IS NOT NULL OR closing IS NOT NULL ORDER BY f, Category

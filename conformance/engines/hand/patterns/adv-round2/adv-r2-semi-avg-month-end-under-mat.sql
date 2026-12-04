-- 2024 by quarter and category: the average over the quarter's months of the month-end stock, and
-- under MAT the same over the months of the year ending at the quarter's last date.
WITH inv AS (SELECT i."Date", cat.Category, i."On Hand" FROM Inventory i JOIN Product p USING (ProductKey)
             JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat USING (CategoryKey)),
me AS (SELECT d.YearMonth, max(d."Date") AS eom FROM "Date" d GROUP BY d.YearMonth),
ms AS (SELECT me.YearMonth, me.eom, c.Category,
         (SELECT sum("On Hand") FROM inv WHERE inv."Date" = me.eom AND inv.Category = c.Category) AS st
       FROM me CROSS JOIN Category c),
q AS (SELECT Year, Quarter, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY Year, Quarter),
r AS (SELECT q.Year, q.Quarter, c.Category,
  (SELECT avg(st) FROM ms WHERE ms.Category = c.Category AND ms.eom BETWEEN q.lo AND q.hi) AS a,
  (SELECT avg(st) FROM ms WHERE ms.Category = c.Category AND ms.eom > q.hi - INTERVAL 1 YEAR AND ms.eom <= q.hi) AS mat
  FROM q CROSS JOIN Category c)
SELECT * FROM r WHERE a IS NOT NULL OR mat IS NOT NULL ORDER BY Year, Quarter, Category

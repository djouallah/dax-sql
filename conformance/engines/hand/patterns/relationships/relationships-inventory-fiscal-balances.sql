-- Fiscal years ending June 30, cut to the date table's dates: the first and last dates of each
-- fiscal year in the table; closing = stock on the last date, opening = stock on the day before
-- the fiscal year's first day. Category through Product and Subcategory; the blank category row too.
WITH fy AS (SELECT "Fiscal Year" AS fy, min(Date) AS fs, max(Date) AS fe,
                   make_date(("Fiscal Year" - 1)::INT, 6, 30) AS od FROM "Date" GROUP BY ALL),
cat AS (SELECT Category FROM Category UNION ALL SELECT NULL),
inv AS (SELECT i.Date, c.Category, i."On Hand" FROM Inventory i
        LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)),
r AS (SELECT fy.fy, cat.Category,
        (SELECT sum("On Hand") FROM inv WHERE inv.Date = fy.od AND inv.Category IS NOT DISTINCT FROM cat.Category) AS o,
        (SELECT sum("On Hand") FROM inv WHERE inv.Date = fy.fe AND inv.Category IS NOT DISTINCT FROM cat.Category) AS c,
        fy.fs, fy.fe
      FROM fy CROSS JOIN cat)
SELECT * FROM r
ORDER BY fy, Category NULLS FIRST

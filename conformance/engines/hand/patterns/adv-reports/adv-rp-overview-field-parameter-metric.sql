-- Metric parameter on "Margin" (Metric Order 1 in the Metric table's definition), by Category (its blank row
-- too: one value, so it is ranked): margin, its dense rank over every Category value (a blank margin counting
-- as 0), and the metric value picked (the margin).
WITH m AS (SELECT cat.Category AS c, sum(s.Quantity * s."Net Price") - sum(s.Quantity * s."Unit Cost") AS margin
           FROM Category cat LEFT JOIN Subcategory sc USING (CategoryKey) LEFT JOIN Product p USING (SubcategoryKey)
           LEFT JOIN Sales s USING (ProductKey) GROUP BY cat.Category
           UNION ALL SELECT NULL, NULL),
allv AS (SELECT coalesce(margin, 0) AS v FROM m)
SELECT c, margin, (SELECT count(DISTINCT v) FROM allv WHERE allv.v > coalesce(m.margin, 0)) + 1, margin
FROM m
ORDER BY margin DESC NULLS LAST, c

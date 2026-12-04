-- Per category (with its blank row): the total; and the sales of the colors the category's products have.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     catcolors AS (SELECT DISTINCT c.Category, p.Color FROM cats c LEFT JOIN Product p ON p.CategoryKey = c.CategoryKey),
     bycolor AS (SELECT p.Color, sum(s.Amount) AS v FROM Sales s JOIN Product p USING (ProductKey) GROUP BY p.Color),
     vv AS (SELECT cc.Category, sum(b.v) AS v FROM catcolors cc LEFT JOIN bycolor b ON b.Color = cc.Color GROUP BY cc.Category),
     t AS (SELECT sum(Amount) AS v FROM Sales)
SELECT c.Category, t.v, vv.v, vv.v
FROM cats c JOIN vv ON vv.Category IS NOT DISTINCT FROM c.Category, t
WHERE t.v IS NOT NULL OR vv.v IS NOT NULL
ORDER BY c.Category NULLS FIRST

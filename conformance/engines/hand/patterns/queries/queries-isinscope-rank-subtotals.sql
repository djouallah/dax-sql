-- 2024, category > subcategory with subtotals. Category and Subcategory are grouped as a cross join
-- (every pair, the blank rows of the tables on a relationship's one side among them): the level
-- label is never blank, so every pair has a row. Category rank (dense, by sales, descending, over
-- every category): on a pair's row the subcategory's filter stays, so only the subcategory's own
-- category has its sales; on the grand total, none. A blank ranks as 0.
WITH cat AS (SELECT Category FROM Category UNION ALL SELECT NULL),
sub AS (SELECT sc.SubcategoryKey, sc.Subcategory, c.Category FROM Subcategory sc JOIN Category c USING (CategoryKey)
        UNION ALL SELECT NULL, NULL, NULL),
x AS (SELECT p.SubcategoryKey, x.Quantity * x."Net Price" AS a
      FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d.Date = x."Order Date" WHERE d.Year = 2024),
ss AS (SELECT sub.*, (SELECT sum(a) FROM x WHERE x.SubcategoryKey = sub.SubcategoryKey) AS sales FROM sub),
pairs AS (SELECT cat.Category, ss.Subcategory, ss.sales AS subsales,
            CASE WHEN ss.Category IS NOT DISTINCT FROM cat.Category THEN ss.sales END AS sales
          FROM cat, ss),
cs AS (SELECT cat.Category, (SELECT sum(sales) FROM ss WHERE ss.Category IS NOT DISTINCT FROM cat.Category) AS sales FROM cat),
cr AS (SELECT cs.*, 1 + (SELECT count(DISTINCT o.sales) FROM cs o WHERE o.sales > coalesce(cs.sales, 0)) AS rnk FROM cs)
SELECT Category, Subcategory, false, false, sales, 'Subcategory',
  1 + CASE WHEN subsales > coalesce(sales, 0) THEN 1 ELSE 0 END FROM pairs
UNION ALL
SELECT Category, NULL, false, true, sales, 'Category', rnk FROM cr
UNION ALL
SELECT NULL, NULL, true, true, (SELECT sum(a) FROM x), 'Total', NULL
ORDER BY 3 DESC, 1 NULLS FIRST, 4 DESC, 2 NULLS FIRST

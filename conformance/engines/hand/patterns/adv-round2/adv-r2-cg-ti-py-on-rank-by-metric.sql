-- By metric and category (the blank row too, its value blank = 0): the dense descending rank of the
-- category's metric among all categories, in 2024 and (PY) in 2023.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
s AS (SELECT sc.CategoryKey, d.Year, sum(sa.Quantity * sa."Net Price") AS sales,
             sum(sa.Quantity * sa."Net Price") - sum(sa.Quantity * sa."Unit Cost") AS margin, sum(sa.Quantity)::DOUBLE AS qty
      FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
      JOIN "Date" d ON d."Date" = sa."Order Date" WHERE d.Year IN (2023, 2024) GROUP BY ALL),
y(Year) AS (VALUES (2023), (2024)),
metric(m, mo) AS (VALUES ('Sales', 0), ('Margin', 1), ('Quantity', 2)),
v AS (SELECT metric.m, metric.mo, c.Category, y.Year,
        coalesce(CASE metric.m WHEN 'Sales' THEN s.sales WHEN 'Margin' THEN s.margin ELSE s.qty END, 0) AS val
      FROM metric CROSS JOIN cats c CROSS JOIN y LEFT JOIN s ON s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey AND s.Year = y.Year),
rk AS (SELECT *, dense_rank() OVER (PARTITION BY m, Year ORDER BY val DESC) AS r FROM v)
SELECT a.m, a.mo, a.Category, a.r, b.r FROM rk a JOIN rk b ON b.m = a.m AND b.Category IS NOT DISTINCT FROM a.Category AND b.Year = 2023
WHERE a.Year = 2024 ORDER BY a.mo, a.Category NULLS FIRST

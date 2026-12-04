-- sales by category and year (rows with sales), densified to every category x year of them;
-- the visual calculation over that grid
WITH g AS (SELECT c.Category AS cat, d.Year AS year, sum(s.Amount) AS s
           FROM Sales s JOIN Product p USING (ProductKey) LEFT JOIN Category c USING (CategoryKey)
           LEFT JOIN Date d ON d.Date = s.OrderDate
           GROUP BY ALL),
     grid AS (SELECT cat, year FROM (SELECT DISTINCT cat FROM g) CROSS JOIN (SELECT DISTINCT year FROM g)),
     v AS (SELECT grid.cat, grid.year, g.s, g.s IS NULL AS dens FROM grid LEFT JOIN g USING (cat, year))
SELECT sum(s) OVER (ORDER BY year, cat ROWS UNBOUNDED PRECEDING) AS calc, cat, year, s, dens
FROM v
ORDER BY cat, year

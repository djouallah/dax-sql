-- Role Bikes: the bike sales. Each metric (sales, margin, quantity) in 2024 under Current, YTD and
-- MAT (from the year's last date: the whole year) and YoY % ((cur - PY) / PY, PY = 2023).
WITH s AS (SELECT d.Year, sum(sa.Quantity * sa."Net Price") AS sales,
                  sum(sa.Quantity * sa."Net Price") - sum(sa.Quantity * sa."Unit Cost") AS margin, sum(sa.Quantity) AS qty
           FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
           JOIN "Date" d ON d."Date" = sa."Order Date" WHERE c.Category = 'Bikes' AND d.Year IN (2023, 2024) GROUP BY ALL),
v AS (SELECT 'Sales' AS metric, 0 AS mo, (SELECT sales FROM s WHERE Year = 2024) AS cur, (SELECT sales FROM s WHERE Year = 2023) AS py
      UNION ALL SELECT 'Margin', 1, (SELECT margin FROM s WHERE Year = 2024), (SELECT margin FROM s WHERE Year = 2023)
      UNION ALL SELECT 'Quantity', 2, (SELECT qty FROM s WHERE Year = 2024), (SELECT qty FROM s WHERE Year = 2023)),
r AS (SELECT metric, mo, 'Current' AS item, 0 AS ord, cur::DOUBLE AS val FROM v
      UNION ALL SELECT metric, mo, 'YTD', 4, cur FROM v
      UNION ALL SELECT metric, mo, 'MAT', 5, cur FROM v
      UNION ALL SELECT metric, mo, 'YoY %', 3, (cur - py) / NULLIF(py, 0) FROM v)
SELECT * FROM r WHERE val IS NOT NULL ORDER BY mo, ord

-- German bike sales by day in each month of 2023 H1: blank days count in N and sort first; between
-- a blank and a number a blank weighs 0, between two blanks the answer is blank (sales are positive,
-- so a 0 result is such a blank). MEDIANX counts the blanks the same way.
WITH s AS (SELECT s."Order Date" AS dt, sum(s.Quantity * s."Net Price") AS a
      FROM Sales s JOIN Customer cu USING (CustomerKey)
      JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
      WHERE cu.Country = 'Germany' AND c.Category = 'Bikes' GROUP BY ALL),
dd AS (SELECT d."Year Month" AS ym, d.Date, s.a FROM "Date" d LEFT JOIN s ON s.dt = d.Date WHERE d.Year = 2023 AND d.Quarter IN (1, 2)),
g AS (SELECT ym, sum(a) AS sales, count(*) AS n, list_sort(list(coalesce(a, 0))) AS x,
        NULLIF(quantile_cont(coalesce(a, 0), 0.5), 0) AS p50i, NULLIF(quantile_cont(coalesce(a, 0), 0.9), 0) AS p90i
      FROM dd GROUP BY ALL),
e AS (SELECT *, 0.5 * (n + 1) AS k50, 0.9 * (n + 1) AS k90 FROM g)
SELECT ym, sales, n, p50i, p90i,
  NULLIF(CASE WHEN k50 >= 1 AND k50 <= n THEN x[floor(k50)::INT] + (CASE WHEN floor(k50) < n THEN x[floor(k50)::INT + 1] - x[floor(k50)::INT] ELSE 0 END) * (k50 - floor(k50)) END, 0),
  NULLIF(CASE WHEN k90 >= 1 AND k90 <= n THEN x[floor(k90)::INT] + (CASE WHEN floor(k90) < n THEN x[floor(k90)::INT + 1] - x[floor(k90)::INT] ELSE 0 END) * (k90 - floor(k90)) END, 0),
  p50i
FROM e ORDER BY ym

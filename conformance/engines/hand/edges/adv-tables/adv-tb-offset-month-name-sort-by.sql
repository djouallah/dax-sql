-- quantity per year and month (ORDERBY and ORDER BY on the name itself, alphabetical), and the previous month's in the year
WITH d AS (SELECT DISTINCT Year, Month, "Month Name" AS mn FROM "Date"),
q AS (
  SELECT d.Year, d.Month, d."Month Name" AS mn, SUM(s.Quantity) AS q
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
  GROUP BY ALL
),
a AS (
  SELECT d.Year, d.Month, d.mn, q.q FROM d LEFT JOIN q ON q.Year = d.Year AND q.Month = d.Month
  UNION ALL SELECT NULL, NULL, NULL, q FROM q WHERE Year IS NULL
),
w AS (SELECT *, lag(q) OVER (PARTITION BY Year ORDER BY mn COLLATE en_us) AS prev FROM a)
SELECT Year, mn, q, prev FROM w
WHERE q IS NOT NULL OR prev IS NOT NULL
ORDER BY Year NULLS FIRST, mn COLLATE en_us NULLS FIRST

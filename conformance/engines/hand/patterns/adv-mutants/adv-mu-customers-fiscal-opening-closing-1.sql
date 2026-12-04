-- per (Fiscal Year, Fiscal Quarter), at its last date L: customers who ordered up to L; up to the
-- day before L's April-March year starts (when that day is in the Date table); up to the end of
-- that year (the last date of the Date table within it)
WITH g AS (SELECT "Fiscal Year" AS fy, "Fiscal Quarter" AS fq, max(Date) AS l FROM "Date" GROUP BY ALL),
y AS (
  SELECT *, make_date(CASE WHEN month(l) >= 4 THEN year(l) ELSE year(l) - 1 END, 4, 1) AS ys FROM g
),
b AS (
  SELECT fy, fq, l,
    (SELECT max(Date) FROM "Date" WHERE Date = ys - 1) AS od,
    (SELECT max(Date) FROM "Date" WHERE Date >= ys AND Date < ys + INTERVAL 1 YEAR) AS cd
  FROM y
),
m AS (
  SELECT fy, fq,
    (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" <= l) AS t,
    (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" <= od) AS o,
    (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" <= cd) AS c
  FROM b
)
SELECT * FROM m WHERE t IS NOT NULL OR o IS NOT NULL OR c IS NOT NULL ORDER BY fy, fq

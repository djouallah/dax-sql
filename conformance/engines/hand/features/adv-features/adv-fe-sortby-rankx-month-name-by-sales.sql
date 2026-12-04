-- months with Date's blank row: RANKX by sales (blank as 0) and by month number descending, DENSE
WITH a AS (SELECT DISTINCT "Month Name" AS n FROM (SELECT "Month Name" FROM "Date" UNION ALL SELECT NULL)),
v AS (SELECT a.n,
  (SELECT SUM(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s."Date" WHERE d."Month Name" = a.n) AS sales,
  (SELECT min("Month Number") FROM "Date" d WHERE d."Month Name" = a.n) AS mn FROM a)
SELECT n, sales,
  rank() OVER (ORDER BY coalesce(sales, 0) DESC),
  dense_rank() OVER (ORDER BY coalesce(mn, 0) DESC)
FROM v ORDER BY n IS NOT NULL, lower(n)

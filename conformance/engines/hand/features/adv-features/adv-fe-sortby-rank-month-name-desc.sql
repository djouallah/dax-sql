-- DENSE ranks over the months with Date's blank row (blank last descending)
WITH a AS (SELECT DISTINCT "Month Name" AS n, "Month Number" AS m FROM (SELECT "Month Name", "Month Number" FROM "Date" UNION ALL SELECT NULL, NULL)),
r AS (SELECT *, dense_rank() OVER (ORDER BY n IS NULL, lower(n) DESC) AS by_name,
  dense_rank() OVER (ORDER BY m IS NULL, m DESC) AS by_num FROM a)
SELECT n, m, by_name, by_num FROM r WHERE m IS NOT NULL ORDER BY m

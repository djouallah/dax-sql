-- week names with Date's blank row, in their text order (the blank first)
WITH w AS (SELECT DISTINCT "Week Name" AS n FROM (SELECT "Week Name" FROM "Date" UNION ALL SELECT NULL))
SELECT n, row_number() OVER (ORDER BY n IS NOT NULL, lower(n)), lag(n) OVER (ORDER BY n IS NOT NULL, lower(n))
FROM w ORDER BY n IS NOT NULL, lower(n)

WITH v AS (SELECT DISTINCT "Month Name" AS m FROM (SELECT "Month Name" FROM "Date" UNION ALL SELECT NULL))
SELECT m, dense_rank() OVER (ORDER BY m NULLS FIRST), row_number() OVER (ORDER BY m NULLS FIRST) FROM v ORDER BY m NULLS FIRST;
WITH a AS (SELECT DISTINCT "Month Name", "Month Number" FROM (SELECT "Month Name", "Month Number" FROM "Date" UNION ALL SELECT NULL, NULL)),
r AS (SELECT *, dense_rank() OVER (ORDER BY "Month Number" NULLS FIRST) AS rk FROM a)
SELECT r.* FROM r WHERE "Month Number" IS NOT NULL ORDER BY "Month Number"

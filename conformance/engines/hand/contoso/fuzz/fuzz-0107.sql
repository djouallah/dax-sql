-- Per month (with the blank row): the rank of a value that does not change over the prices is 1; all
-- tie for the top 4.
SELECT Month, 1 AS m0 FROM (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL)

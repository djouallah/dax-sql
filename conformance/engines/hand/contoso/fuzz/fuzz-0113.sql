-- Per month (with the blank row): the rank over the years of a value that does not change over them
-- is 1; all tie for the top 2.
SELECT Month, 1 AS m0 FROM (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL)

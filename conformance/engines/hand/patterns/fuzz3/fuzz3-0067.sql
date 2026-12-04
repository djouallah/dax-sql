-- VALUES('Date'[Year]) with its blank row: '|2022|...', the same for every city; TOPN 1 keeps the ties.
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     y AS (SELECT DISTINCT Year::VARCHAR AS x FROM "Date" UNION ALL SELECT NULL),
     l AS (SELECT length(left(upper(string_agg(coalesce(x, ''), '|' ORDER BY x ASC NULLS FIRST)), 6)) AS m0 FROM y)
SELECT c.City, l.m0 FROM c, l

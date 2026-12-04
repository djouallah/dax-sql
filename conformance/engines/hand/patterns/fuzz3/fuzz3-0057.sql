WITH c AS (SELECT DISTINCT Currency AS x FROM Currency UNION ALL SELECT NULL),
     m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL)
SELECT (SELECT max("Net Price") FROM Sales),
       (SELECT length(left(upper(string_agg(coalesce(x, ''), '|' ORDER BY x ASC NULLS FIRST)), 3)) FROM c),
       (SELECT 2 * count(*) FROM m)

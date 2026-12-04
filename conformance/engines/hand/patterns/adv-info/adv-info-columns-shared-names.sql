-- INFO.VIEW.COLUMNS (RowNumber left out): column names in more than one table, the tables listed in order.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value->>'name' AS cname FROM tbl, json_each(t, '$.columns'))
SELECT min(cname), count(*), string_agg(tname, ',' ORDER BY lower(tname))
FROM col GROUP BY lower(cname) HAVING count(*) > 1
ORDER BY lower(min(cname))

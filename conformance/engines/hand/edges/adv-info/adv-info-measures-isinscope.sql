-- INFO.MEASURES whose formula contains ISINSCOPE or ISBLANK (CONTAINSSTRING: case-insensitive).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11)),
msr AS (SELECT tname, value AS ms FROM tbl, json_each(t, '$.measures'))
SELECT ms->>'name'
FROM msr
WHERE ms->>'expression' ILIKE '%ISINSCOPE%' OR ms->>'expression' ILIKE '%ISBLANK%'
ORDER BY lower(ms->>'name')

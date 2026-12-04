-- INFO.MEASURES whose expression starts with a line feed.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures'))
SELECT mname FROM msr WHERE left(expr, 1) = chr(10) ORDER BY lower(mname)

-- INFO.VIEW.TABLES with each table's columns (RowNumber left out) and measures, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns'))
SELECT tname, nullif(coalesce(json_array_length(t, '$.columns'), 0), 0), nullif(coalesce(json_array_length(t, '$.measures'), 0), 0)
FROM tbl ORDER BY lower(tname)

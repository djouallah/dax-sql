-- INFO.VIEW.MEASURES grouped by home table: the tables with measures.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname FROM tbl, json_each(t, '$.measures'))
SELECT tname, count(*) FROM msr GROUP BY tname ORDER BY lower(tname)

-- INFO.VIEW.COLUMNS sorted by another column, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns'))
SELECT tname, cname, c->>'sortByColumn' FROM col WHERE c->>'sortByColumn' IS NOT NULL
ORDER BY lower(tname), lower(cname)

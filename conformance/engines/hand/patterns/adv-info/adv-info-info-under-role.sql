-- INFO.VIEW.COLUMNS under a row-level security role: the Customer columns (a role filters rows, not columns).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns'))
SELECT cname FROM col WHERE tname = 'Customer' ORDER BY lower(cname)

-- INFO.ROLES joined to their table permissions (the row filters) and the filtered table.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11)),
role AS (SELECT value AS r FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT r->>'name' AS rname, value AS tp FROM role, json_each(r, '$.tablePermissions'))
SELECT rname, tp->>'name', tp->>'filterExpression'
FROM perm JOIN tbl ON tbl.tname = tp->>'name'
ORDER BY lower(rname)

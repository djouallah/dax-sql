-- INFO.ROLES, each with its (largest) table permission filter.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT rname, value->>'filterExpression' AS f FROM role, json_each(r, '$.tablePermissions'))
SELECT role.rname, (SELECT max(f) FROM perm WHERE perm.rname = role.rname) FROM role ORDER BY lower(role.rname)

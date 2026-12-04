WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT rname, value AS tp FROM role, json_each(r, '$.tablePermissions')),
mperm(name, code) AS (VALUES ('none', 1), ('read', 2), ('readRefresh', 3), ('refresh', 4), ('administrator', 5)),
x AS (SELECT 1)
-- the tables the role NoReturns can see: a table permission with metadataPermission none hides the table.
SELECT tname FROM tbl
WHERE NOT EXISTS (SELECT 1 FROM perm WHERE rname = 'NoReturns' AND tp->>'name' = tbl.tname AND tp->>'metadataPermission' = 'none')
ORDER BY lower(tname)

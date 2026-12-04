WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT rname, value AS tp FROM role, json_each(r, '$.tablePermissions')),
mperm(name, code) AS (VALUES ('none', 1), ('read', 2), ('readRefresh', 3), ('refresh', 4), ('administrator', 5)),
x AS (SELECT 1)
SELECT rname, mperm.code, r->>'description' FROM role JOIN mperm ON mperm.name = r->>'modelPermission' ORDER BY lower(rname)

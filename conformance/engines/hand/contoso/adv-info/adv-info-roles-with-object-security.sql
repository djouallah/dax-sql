WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT rname, value AS tp FROM role, json_each(r, '$.tablePermissions')),
mperm(name, code) AS (VALUES ('none', 1), ('read', 2), ('readRefresh', 3), ('refresh', 4), ('administrator', 5)),
x AS (SELECT 1)
-- a role with a table permission hiding its table (metadataPermission none), or any column permission.
SELECT rname FROM role
WHERE EXISTS (SELECT 1 FROM perm WHERE perm.rname = role.rname AND (tp->>'metadataPermission' = 'none' OR json_array_length(tp->'columnPermissions') > 0))
ORDER BY lower(rname)

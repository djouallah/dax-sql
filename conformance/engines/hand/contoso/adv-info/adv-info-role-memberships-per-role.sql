WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT rname, value AS tp FROM role, json_each(r, '$.tablePermissions')),
mperm(name, code) AS (VALUES ('none', 1), ('read', 2), ('readRefresh', 3), ('refresh', 4), ('administrator', 5)),
x AS (SELECT 1)
-- each role's members in the model (none: COUNTROWS of none is blank).
SELECT rname, nullif(coalesce(json_array_length(r->'members'), 0), 0) FROM role ORDER BY lower(rname)

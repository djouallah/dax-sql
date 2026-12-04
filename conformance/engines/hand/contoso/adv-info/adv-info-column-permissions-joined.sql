-- INFO.COLUMNPERMISSIONS: each role's column permissions, read from the model (metadataPermission none = 1).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
tp AS (SELECT rname, value AS p, value->>'name' AS tname FROM role, json_each(r, '$.tablePermissions')),
cp AS (SELECT rname, tname, value->>'name' AS cname, value->>'metadataPermission' AS perm FROM tp, json_each(p, '$.columnPermissions')),
pcode(name, code) AS (VALUES ('default', 0), ('none', 1), ('read', 2))
SELECT rname, tname, cname, pcode.code FROM cp JOIN pcode ON pcode.name = perm
ORDER BY lower(rname), lower(tname), lower(cname)

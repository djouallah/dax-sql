-- INFO.TABLEPERMISSIONS with role and table names, read from the model (metadataPermission none = 1).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
tp AS (SELECT rname, value->>'name' AS tname, value->>'filterExpression' AS fx, coalesce(value->>'metadataPermission', 'default') AS perm FROM role, json_each(r, '$.tablePermissions')),
pcode(name, code) AS (VALUES ('default', 0), ('none', 1), ('read', 2))
SELECT rname, tname, fx, pcode.code, 1 FROM tp JOIN pcode ON pcode.name = perm
ORDER BY lower(rname), lower(tname)

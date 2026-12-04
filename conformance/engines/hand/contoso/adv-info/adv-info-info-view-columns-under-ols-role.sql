WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
role AS (SELECT value AS r, value->>'name' AS rname FROM j, json_each(m, '$.model.roles')),
perm AS (SELECT rname, value AS tp FROM role, json_each(r, '$.tablePermissions')),
mperm(name, code) AS (VALUES ('none', 1), ('read', 2), ('readRefresh', 3), ('refresh', 4), ('administrator', 5)),
x AS (SELECT 1)
-- Product's columns the role NoPrice can see: a column permission with metadataPermission none hides it.
SELECT cname FROM col
WHERE tname = 'Product' AND NOT EXISTS (
  SELECT 1 FROM perm, json_each(tp, '$.columnPermissions') cp
  WHERE rname = 'NoPrice' AND tp->>'name' = col.tname AND cp.value->>'name' = col.cname AND cp.value->>'metadataPermission' = 'none')
ORDER BY lower(cname)

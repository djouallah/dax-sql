WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
x AS (SELECT 1)
-- INFO.EXTENDEDPROPERTIES: each column's extended property (object type 4 = column, type json = 1, value as JSON text).
SELECT cname, 4, value->>'name', CASE value->>'type' WHEN 'json' THEN 1 ELSE 0 END, CASE value->>'type' WHEN 'json' THEN
  -- a json value printed indented, two spaces a level
  '{' || chr(10) || (SELECT string_agg('  "' || k.key || '": ' || k.value::VARCHAR, ',' || chr(10)) FROM json_each(value->'value') k) || chr(10) || '}'
  ELSE value->>'value' END
FROM col, json_each(c, '$.extendedProperties')
ORDER BY lower(cname), lower(value->>'name')

-- INFO.MEASURES whose expression contains WINDOW(, OFFSET( or INDEX( (case-insensitive, as CONTAINSSTRING).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT value->>'name' AS mname, lower(value->>'expression') AS expr FROM tbl, json_each(t, '$.measures'))
SELECT mname FROM msr WHERE contains(expr, 'window(') OR contains(expr, 'offset(') OR contains(expr, 'index(')
ORDER BY lower(mname)

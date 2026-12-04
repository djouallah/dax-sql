-- INFO.MEASURES that name USERELATIONSHIP or CROSSFILTER, and which (USERELATIONSHIP first).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures'))
SELECT mname, expr, CASE WHEN contains(lower(expr), 'userelationship') THEN 'USERELATIONSHIP' ELSE 'CROSSFILTER' END
FROM msr WHERE contains(lower(expr), 'userelationship') OR contains(lower(expr), 'crossfilter')
ORDER BY lower(mname)

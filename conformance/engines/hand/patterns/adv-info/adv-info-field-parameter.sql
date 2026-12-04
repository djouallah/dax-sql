-- INFO.VIEW.COLUMNS of the Metric field parameter table: type, source column (a calculated table's column
-- is its own source), sort-by column, and extended properties as {"<name>":<value, indented JSON>}.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
ep AS (SELECT cname, e.value->>'name' AS ename, e.value->'value' AS v FROM col, json_each(c, '$.extendedProperties') e WHERE tname = 'Metric'),
epv AS (SELECT cname, ename, '{' || chr(10) || string_agg('  "' || k.key || '": ' || CAST(k.value AS VARCHAR), ',' || chr(10) ORDER BY k.rowid) || chr(10) || '}' AS txt
        FROM ep, json_each(v) k GROUP BY cname, ename),
props AS (SELECT cname, '{' || string_agg('"' || ename || '":' || txt, ',') || '}' AS txt FROM epv GROUP BY cname)
SELECT col.cname, CASE c->>'type' WHEN 'calculatedTableColumn' THEN 'CalculatedTableColumn' WHEN 'calculated' THEN 'Calculated' ELSE 'Data' END,
       CASE WHEN c->>'type' = 'calculatedTableColumn' THEN col.cname ELSE c->>'sourceColumn' END, c->>'sortByColumn', props.txt
FROM col LEFT JOIN props ON props.cname = col.cname WHERE tname = 'Metric' ORDER BY lower(col.cname)

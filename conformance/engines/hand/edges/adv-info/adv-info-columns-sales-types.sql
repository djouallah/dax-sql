-- INFO.COLUMNS of Sales but its RowNumber (Type 3): data columns (Type 1) with type code and source column.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11))
SELECT cname, dtype.code, 1, c->>'sourceColumn'
FROM col JOIN dtype ON dtype.name = c->>'dataType'
WHERE tname = 'Sales' AND coalesce(c->>'type', 'data') = 'data'
ORDER BY lower(cname)

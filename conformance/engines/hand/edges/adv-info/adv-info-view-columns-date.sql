-- INFO.VIEW.COLUMNS of Date (its RowNumber left out): name, data type's display name, sort-by column, key flag.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11)),
dname(name, label) AS (VALUES ('string', 'Text'), ('int64', 'Integer'), ('double', 'Decimal Number'), ('dateTime', 'Date'), ('decimal', 'Fixed Decimal Number'), ('boolean', 'True/False'))
SELECT cname, dname.label, c->>'sortByColumn', coalesce((c->>'isKey')::BOOLEAN, false)
FROM col JOIN dname ON dname.name = c->>'dataType'
WHERE tname = 'Date'
ORDER BY lower(cname)

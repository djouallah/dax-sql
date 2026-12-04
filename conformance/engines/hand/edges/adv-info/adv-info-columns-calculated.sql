-- INFO.COLUMNS of Type 2: the model's calculated columns (those of type calculated), read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11))
SELECT tname, cname, dtype.code, c->>'expression'
FROM col LEFT JOIN dtype ON dtype.name = c->>'dataType'
WHERE c->>'type' = 'calculated'
ORDER BY lower(tname), lower(cname)

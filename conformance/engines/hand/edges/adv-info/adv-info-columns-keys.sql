-- INFO.COLUMNS' key columns: each column marked isKey in the model (not unique-enforced, nullable),
-- and, for a table with no such column, its RowNumber column (int64, unique, not nullable).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11))
SELECT tname, cname, dtype.code, false, true
FROM col JOIN dtype ON dtype.name = c->>'dataType'
WHERE (c->>'isKey')::BOOLEAN
UNION ALL
SELECT tname, 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61', 6, true, false
FROM tbl
WHERE NOT EXISTS (SELECT 1 FROM col WHERE col.tname = tbl.tname AND (c->>'isKey')::BOOLEAN)
ORDER BY 1, 2

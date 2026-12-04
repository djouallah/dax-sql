-- INFO.COLUMNS' key columns: each column marked isKey (not unique-enforced, nullable), and, for a
-- table with no such column, its RowNumber column (unique, not nullable).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11)),
ctype(name, code) AS (VALUES ('data', 1), ('calculated', 2), ('calculatedTableColumn', 4)),
-- INFO.COLUMNS: the model's columns with their type codes, and each table's RowNumber column (Type 3)
icol AS (
  SELECT tname, cname, dtype.code AS dt, ctype.code AS ty, c->>'sourceColumn' AS src, c->>'expression' AS expr,
         coalesce((c->>'isKey')::BOOLEAN, false) AS iskey, c->>'sortByColumn' AS sortby
  FROM col JOIN dtype ON dtype.name = c->>'dataType' JOIN ctype ON ctype.name = coalesce(c->>'type', 'data')
  UNION ALL
  SELECT tname, 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61', 6, 3, NULL, NULL, false, NULL FROM tbl)
SELECT * FROM (SELECT tname, cname, false, true FROM icol WHERE iskey
UNION ALL
SELECT tname, cname, true, false FROM icol i WHERE ty = 3
  AND NOT EXISTS (SELECT 1 FROM icol k WHERE k.tname = i.tname AND k.iskey)
) x(tn, cn, u, n) ORDER BY lower(tn), lower(cn)

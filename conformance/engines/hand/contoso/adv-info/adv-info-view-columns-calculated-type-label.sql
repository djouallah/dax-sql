WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, value->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
-- INFO.VIEW.COLUMNS: the model's columns, and each table's RowNumber column
vcol AS (
  SELECT tname, cname, CASE c->>'dataType' WHEN 'string' THEN 'Text' WHEN 'int64' THEN 'Integer' WHEN 'double' THEN 'Number' WHEN 'decimal' THEN 'Currency' WHEN 'dateTime' THEN 'Date' WHEN 'boolean' THEN 'Boolean' END AS dt, CASE coalesce(c->>'type', 'data') WHEN 'data' THEN 'Data' WHEN 'calculated' THEN 'Calculated' ELSE 'CalculatedTableColumn' END AS ty, c->>'sourceColumn' AS src, c->>'expression' AS expr,
         coalesce((c->>'isKey')::BOOLEAN, false) AS iskey, c->>'sortByColumn' AS sortby, coalesce(c->>'dataCategory', 'Regular') AS cat,
         coalesce((c->>'isHidden')::BOOLEAN, false) AS hidden, (SELECT '{' || string_agg(to_json(e->>'name')::VARCHAR || ':' || CASE WHEN e->>'type' = 'json' THEN regexp_replace(json_pretty(e->'value'), '    ', '  ', 'g') ELSE to_json(e->>'value')::VARCHAR END, ',') || '}' FROM (SELECT unnest(CAST(c->'extendedProperties' AS JSON[])) AS e)) AS ext
  FROM col
  UNION ALL
  SELECT tname, 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61', 'Integer', 'RowNumber', NULL, NULL, false, NULL, 'RowNumber', true, NULL FROM tbl)
SELECT tname, cname, ty, src FROM vcol WHERE tname IN ('Customer', 'Big Products') AND cat <> 'RowNumber' ORDER BY lower(tname), lower(cname)

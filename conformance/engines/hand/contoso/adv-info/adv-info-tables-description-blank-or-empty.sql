-- A description never set is BLANK; BLANK == "" is false.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
x AS (SELECT 1)
SELECT nullif(count(*) FILTER (WHERE t->>'description' IS NULL), 0), nullif(count(*) FILTER (WHERE t->>'description' = ''), 0), nullif(count(*), 0) FROM tbl

WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
part AS (SELECT value AS p FROM tbl, json_each(t, '$.partitions')),
x AS (SELECT 1)
SELECT p->>'name', p->'source'->>'expression' FROM part WHERE p->'source'->>'type' = 'calculated' ORDER BY lower(p->>'name')

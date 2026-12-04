WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS name, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
x AS (SELECT 1)
SELECT name, expr FROM msr WHERE lower(name) = 'sales amount'

-- INFO.ANNOTATIONS of tables named dax-sql: the model sets none, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
ann AS (SELECT value->>'name' AS name FROM tbl, json_each(t, '$.annotations'))
SELECT NOT EXISTS (SELECT 1 FROM ann WHERE name = 'dax-sql')

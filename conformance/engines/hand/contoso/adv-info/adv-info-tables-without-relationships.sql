WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
rel AS (SELECT value AS r FROM j, json_each(m, '$.model.relationships'))
SELECT tname FROM tbl EXCEPT (SELECT r->>'fromTable' FROM rel UNION ALL SELECT r->>'toTable' FROM rel) ORDER BY 1

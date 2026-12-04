WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
x AS (SELECT 1)
SELECT tname, json_extract_string(t, '$.partitions[0].source.expression') FROM tbl WHERE json_extract_string(t, '$.partitions[0].source.type') = 'calculated' ORDER BY lower(tname)

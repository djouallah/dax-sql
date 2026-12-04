WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
meas AS (SELECT tname FROM tbl, json_each(t, '$.measures'))
SELECT tname FROM tbl EXCEPT SELECT tname FROM meas ORDER BY 1

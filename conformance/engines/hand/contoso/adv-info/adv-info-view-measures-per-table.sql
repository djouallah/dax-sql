WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
meas AS (SELECT tname, value AS x, value->>'name' AS mname FROM tbl, json_each(t, '$.measures'))
SELECT tname, count(*) FROM meas GROUP BY tname ORDER BY lower(tname)

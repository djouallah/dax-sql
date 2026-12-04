WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
meas AS (SELECT tname, value AS x, value->>'name' AS mname FROM tbl, json_each(t, '$.measures'))
SELECT tname, mname, x->>'expression', x->>'formatString', coalesce((x->>'isHidden')::BOOLEAN, false), x->>'displayFolder' FROM meas ORDER BY lower(tname), lower(mname)

WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
x AS (SELECT 1)
SELECT tname, coalesce((t->>'isHidden')::BOOLEAN, false), coalesce((t->>'isPrivate')::BOOLEAN, false) FROM tbl WHERE tname = 'Sales'

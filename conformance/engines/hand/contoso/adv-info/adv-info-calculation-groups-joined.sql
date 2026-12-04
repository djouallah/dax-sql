-- INFO.CALCULATIONGROUPS with its table's name, read from the model, by precedence.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables'))
SELECT tname, t->'calculationGroup'->>'description', (t->'calculationGroup'->>'precedence')::BIGINT AS p
FROM tbl WHERE (t->'calculationGroup') IS NOT NULL
ORDER BY p

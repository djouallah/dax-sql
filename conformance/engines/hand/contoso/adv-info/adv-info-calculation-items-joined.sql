-- INFO.CALCULATIONITEMS with its group's table, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
item AS (SELECT tname, value->>'name' AS name, (value->>'ordinal')::BIGINT AS ordinal, value->>'expression' AS expr
         FROM tbl, json_each(t, '$.calculationGroup.calculationItems'))
SELECT tname, name, ordinal, expr FROM item ORDER BY lower(tname), ordinal

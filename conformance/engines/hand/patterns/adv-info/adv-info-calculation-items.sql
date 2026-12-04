-- INFO.CALCULATIONITEMS read from the model, in ordinal order.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
item AS (SELECT value AS i FROM tbl, json_each(t, '$.calculationGroup.calculationItems'))
SELECT (i->>'ordinal')::BIGINT, i->>'name', i->>'expression' FROM item ORDER BY (i->>'ordinal')::BIGINT

-- INFO.VIEW.TABLES: each table's data category (Regular when not set) and calculation group precedence, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables'))
SELECT tname, coalesce(t->>'dataCategory', 'Regular'), (t->'calculationGroup'->>'precedence')::BIGINT FROM tbl ORDER BY lower(tname)

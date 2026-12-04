-- INFO.VIEW.TABLES: an entity partition is Direct Lake, a calculated table or calculation group Import.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables'))
SELECT tname, coalesce(t->>'dataCategory', 'Regular'), coalesce((t->>'isHidden')::BOOLEAN, false),
       CASE WHEN json_extract_string(t, '$.partitions[0].source.type') = 'entity' THEN 'Direct Lake' ELSE 'Import' END
FROM tbl ORDER BY lower(tname)

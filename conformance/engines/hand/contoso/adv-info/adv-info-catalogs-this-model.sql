-- INFO.CATALOGS: the model's name and compatibility level, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim'))
SELECT m->>'name', (m->>'compatibilityLevel')::BIGINT FROM j WHERE m->>'name' = 'dax-conformance-contoso'

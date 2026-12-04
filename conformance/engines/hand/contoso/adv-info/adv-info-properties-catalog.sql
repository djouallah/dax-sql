WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
x AS (SELECT 1)
-- the Catalog property: the deployed model's name.
SELECT 'Catalog', m->>'name' FROM j

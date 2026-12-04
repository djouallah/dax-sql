WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
x AS (SELECT 1)
-- INFO.MODEL: culture, discourageImplicitMeasures, the data source version (TOM's PowerBIDataSourceVersion: powerBI_V3 = 2), no description.
SELECT m->'model'->>'culture', coalesce((m->'model'->>'discourageImplicitMeasures')::BOOLEAN, false),
       CASE m->'model'->>'defaultPowerBIDataSourceVersion' WHEN 'powerBI_V1' THEN 0 WHEN 'powerBI_V2' THEN 1 WHEN 'powerBI_V3' THEN 2 END,
       m->'model'->>'description'
FROM j

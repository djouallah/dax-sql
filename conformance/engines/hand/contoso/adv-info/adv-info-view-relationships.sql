WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
rel AS (SELECT value->>'name' AS name, value->>'fromTable' AS ft, value->>'fromColumn' AS fc, value->>'toTable' AS tt, value->>'toColumn' AS tc,
               coalesce(value->>'fromCardinality', 'many') AS fcard, coalesce(value->>'toCardinality', 'one') AS tcard,
               coalesce((value->>'isActive')::BOOLEAN, true) AS active, coalesce(value->>'crossFilteringBehavior', 'oneDirection') AS cfb
        FROM j, json_each(m, '$.model.relationships')),
-- the view spells enums with a capital first letter
vw AS (SELECT name, ft, fc, tt, tc, upper(left(fcard, 1)) || substr(fcard, 2) AS fcard, upper(left(tcard, 1)) || substr(tcard, 2) AS tcard, active,
              upper(left(cfb, 1)) || substr(cfb, 2) AS cfb FROM rel)
SELECT name, ft, fc, fcard, tt, tc, tcard, active, cfb FROM vw ORDER BY lower(name)

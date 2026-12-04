-- INFO.RELATIONSHIPS with equal cardinalities (TOM codes: one 1, many 2; oneDirection 1, bothDirections 2).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
rel AS (SELECT value->>'name' AS name, value->>'fromTable' AS ft, value->>'fromColumn' AS fc, value->>'toTable' AS tt, value->>'toColumn' AS tc,
               coalesce(value->>'fromCardinality', 'many') AS fcard, coalesce(value->>'toCardinality', 'one') AS tcard,
               coalesce((value->>'isActive')::BOOLEAN, true) AS active, coalesce(value->>'crossFilteringBehavior', 'oneDirection') AS cfb
        FROM j, json_each(m, '$.model.relationships'))
SELECT name, CASE fcard WHEN 'one' THEN 1 ELSE 2 END, CASE tcard WHEN 'one' THEN 1 ELSE 2 END,
       CASE cfb WHEN 'oneDirection' THEN 1 WHEN 'bothDirections' THEN 2 ELSE 3 END
FROM rel WHERE fcard = tcard
ORDER BY lower(name)

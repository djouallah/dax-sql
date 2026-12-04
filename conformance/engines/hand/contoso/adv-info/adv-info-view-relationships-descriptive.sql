WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
rel AS (SELECT value->>'name' AS name, value->>'fromTable' AS ft, value->>'fromColumn' AS fc, value->>'toTable' AS tt, value->>'toColumn' AS tc,
               coalesce(value->>'fromCardinality', 'many') AS fcard, coalesce(value->>'toCardinality', 'one') AS tcard,
               coalesce((value->>'isActive')::BOOLEAN, true) AS active, coalesce(value->>'crossFilteringBehavior', 'oneDirection') AS cfb
        FROM j, json_each(m, '$.model.relationships')),
-- the view spells enums with a capital first letter
vw AS (SELECT name, ft, fc, tt, tc, upper(left(fcard, 1)) || substr(fcard, 2) AS fcard, upper(left(tcard, 1)) || substr(tcard, 2) AS tcard, active,
              upper(left(cfb, 1)) || substr(cfb, 2) AS cfb FROM rel)
SELECT '''' || ft || '''[' || fc || '] ' || CASE fcard WHEN 'Many' THEN '*' ELSE '1' END || CASE cfb WHEN 'BothDirections' THEN '[<->]' ELSE '[<-]' END || CASE tcard WHEN 'Many' THEN '*' ELSE '1' END || ' ''' || tt || '''[' || tc || ']' AS r, active FROM vw ORDER BY lower(r)

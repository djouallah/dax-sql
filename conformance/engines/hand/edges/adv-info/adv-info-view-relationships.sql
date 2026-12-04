WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
rel AS (SELECT value->>'name' AS name, value->>'fromTable' AS ft, value->>'fromColumn' AS fc, value->>'toTable' AS tt, value->>'toColumn' AS tc,
               coalesce(value->>'fromCardinality', 'many') AS fcard, coalesce(value->>'toCardinality', 'one') AS tcard,
               coalesce((value->>'isActive')::BOOLEAN, true) AS active, coalesce(value->>'crossFilteringBehavior', 'oneDirection') AS cfb
        FROM j, json_each(m, '$.model.relationships')),
-- INFO.VIEW.RELATIONSHIPS: each relationship, and a one-to-one one also read from its other end.
vrel AS (
  SELECT name, ft, fc, tt, tc, fcard, tcard, active, cfb FROM rel
  UNION ALL
  SELECT name, tt, tc, ft, fc, tcard, fcard, active, cfb FROM rel WHERE fcard = 'one' AND tcard = 'one'),
vw AS (SELECT name, ft, fc, tt, tc, upper(left(fcard, 1)) || substr(fcard, 2) AS fcard, upper(left(tcard, 1)) || substr(tcard, 2) AS tcard,
              active, upper(left(cfb, 1)) || substr(cfb, 2) AS cfb FROM vrel)
SELECT name, ft || '[' || fc || ']', fcard, tt || '[' || tc || ']', tcard, active, cfb
FROM vw
-- a one-to-one relationship read from its other end first, as Power BI lists it
ORDER BY lower(name), ft = (SELECT max(r.ft) FROM rel r WHERE r.name = vw.name)

-- INFO.RELATIONSHIPS named through INFO.TABLES/INFO.COLUMNS against INFO.VIEW.RELATIONSHIPS: the count of
-- relationships and of those missing from the view (EXCEPT keeps the first table's rows absent from the second; COUNTROWS of none is blank).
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
              active, upper(left(cfb, 1)) || substr(cfb, 2) AS cfb FROM vrel),
info AS (SELECT name, ft || '[' || fc || ']' AS f, tt || '[' || tc || ']' AS t FROM rel),
viewn AS (SELECT name, ft || '[' || fc || ']' AS f, tt || '[' || tc || ']' AS t FROM vw),
x AS (SELECT * FROM info WHERE NOT EXISTS (SELECT 1 FROM viewn WHERE lower(viewn.name) = lower(info.name) AND lower(viewn.f) = lower(info.f) AND lower(viewn.t) = lower(info.t)))
SELECT (SELECT count(*) FROM info), nullif((SELECT count(*) FROM x), 0)

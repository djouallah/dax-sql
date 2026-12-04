-- Walking INFO.VIEW.RELATIONSHIPS from Sales[StoreKey]: each hop the greatest active target (MAXX, case-insensitive).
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
s1 AS (SELECT max(tt COLLATE NOCASE) AS t FROM vw WHERE ft = 'Sales' AND fc = 'StoreKey'),
s2 AS (SELECT max(tt COLLATE NOCASE) AS t FROM vw, s1 WHERE vw.ft = s1.t AND active),
s3 AS (SELECT max(tt COLLATE NOCASE) AS t FROM vw, s2 WHERE vw.ft = s2.t AND active)
SELECT s1.t, s2.t, s3.t FROM s1, s2, s3

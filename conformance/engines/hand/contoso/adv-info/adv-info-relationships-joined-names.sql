WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
rel AS (SELECT value->>'name' AS name, value->>'fromTable' AS ft, value->>'fromColumn' AS fc, value->>'toTable' AS tt, value->>'toColumn' AS tc,
               coalesce(value->>'fromCardinality', 'many') AS fcard, coalesce(value->>'toCardinality', 'one') AS tcard,
               coalesce((value->>'isActive')::BOOLEAN, true) AS active, coalesce(value->>'crossFilteringBehavior', 'oneDirection') AS cfb,
               coalesce(value->>'securityFilteringBehavior', 'oneDirection') AS sfb, coalesce((value->>'relyOnReferentialIntegrity')::BOOLEAN, false) AS rri,
               coalesce(value->>'joinOnDateBehavior', 'dateAndTime') AS jod
        FROM j, json_each(m, '$.model.relationships')),
-- INFO.VIEW.RELATIONSHIPS: each relationship, and a one-to-one one also read from its other end.
vrel AS (SELECT name, ft, fc, tt, tc, fcard, tcard, active, cfb, sfb, rri FROM rel
         UNION ALL SELECT name, tt, tc, ft, fc, tcard, fcard, active, cfb, sfb, rri FROM rel WHERE fcard = 'one' AND tcard = 'one'),
-- the view spells enums with a capital first letter
vw AS (SELECT name, ft, fc, tt, tc, upper(left(fcard, 1)) || substr(fcard, 2) AS fcard, upper(left(tcard, 1)) || substr(tcard, 2) AS tcard, active,
              upper(left(cfb, 1)) || substr(cfb, 2) AS cfb, upper(left(sfb, 1)) || substr(sfb, 2) AS sfb, rri FROM vrel),
card(name, code) AS (VALUES ('none', 0), ('one', 1), ('many', 2)),
cfbc(name, code) AS (VALUES ('oneDirection', 1), ('bothDirections', 2), ('automatic', 3)),
jodc(name, code) AS (VALUES ('dateAndTime', 1), ('datePartOnly', 2)),
x AS (SELECT 1)
SELECT rel.name, ft, fc, tt, tc, active, 1, cfbc.code, fc_.code, tc_.code
FROM rel JOIN cfbc ON cfbc.name = rel.cfb JOIN card fc_ ON fc_.name = rel.fcard JOIN card tc_ ON tc_.name = rel.tcard
ORDER BY lower(rel.name)

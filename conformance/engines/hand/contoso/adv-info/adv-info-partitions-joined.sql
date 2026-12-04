WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
part AS (SELECT tname, value AS p FROM tbl, json_each(t, '$.partitions')),
ptype(name, code) AS (VALUES ('query', 1), ('calculated', 2), ('none', 3), ('m', 4), ('entity', 5), ('policyRange', 6), ('calculationGroup', 7)),
x AS (SELECT 1)
-- TOM's ModeType: an entity partition is Direct Lake (5), the others default (2).
SELECT tname, p->>'name', ptype.code, CASE p->'source'->>'type' WHEN 'entity' THEN 5 ELSE 2 END
FROM part JOIN ptype ON ptype.name = p->'source'->>'type'
ORDER BY lower(tname), lower(p->>'name')

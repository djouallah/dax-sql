-- INFO.PARTITIONS of the Metric calculated table: its type (TOM's PartitionSourceType: calculated 2) and DAX.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
ptype(name, code) AS (VALUES ('query', 1), ('calculated', 2), ('none', 3), ('m', 4), ('entity', 5), ('policyRange', 6), ('calculationGroup', 7)),
part AS (SELECT value AS p FROM tbl, json_each(t, '$.partitions'))
SELECT p->>'name', ptype.code, p->'source'->>'expression'
FROM part JOIN ptype ON ptype.name = p->'source'->>'type' WHERE p->>'name' = 'Metric'

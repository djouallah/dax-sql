-- INFO.PARTITIONS grouped by source type (TOM's PartitionSourceType: entity 5, calculationGroup 7).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value AS c, c->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
dtype(name, code) AS (VALUES ('string', 2), ('int64', 6), ('double', 8), ('dateTime', 9), ('decimal', 10), ('boolean', 11)),
ptype(name, code) AS (VALUES ('query', 1), ('calculated', 2), ('none', 3), ('m', 4), ('entity', 5), ('policyRange', 6), ('calculationGroup', 7)),
part AS (SELECT value AS p FROM tbl, json_each(t, '$.partitions'))
SELECT ptype.code, count(*)
FROM part JOIN ptype ON ptype.name = p->'source'->>'type'
GROUP BY ptype.code
ORDER BY ptype.code

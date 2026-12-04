-- VALUES(Product[Color]): the colors and, Product being on the one side of relationships (Direct Lake), its blank row;
-- the filter keeps them all when the model's Product table has a Color column.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
col AS (SELECT tname, value->>'name' AS cname FROM tbl, json_each(t, '$.columns')),
rel AS (SELECT value->>'toTable' AS tt, coalesce(value->>'toCardinality', 'one') AS card FROM j, json_each(m, '$.model.relationships')),
v AS (SELECT DISTINCT Color FROM Product
      UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM rel WHERE tt = 'Product' AND card = 'one'))
SELECT Color FROM v WHERE EXISTS (SELECT 1 FROM col WHERE tname = 'Product' AND cname = 'Color')
ORDER BY Color NULLS FIRST

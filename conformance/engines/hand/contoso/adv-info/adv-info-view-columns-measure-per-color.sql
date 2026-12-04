-- SUMMARIZECOLUMNS(Product[Color]): the colors and Product's blank row (one side of relationships, Direct Lake),
-- the column count the same on each (INFO.VIEW.COLUMNS: the model's columns and a RowNumber column per table).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, value->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
ncol AS (SELECT (SELECT count(*) FROM tbl, json_each(t, '$.columns')) + (SELECT count(*) FROM tbl) AS n),
rel AS (SELECT value->>'toTable' AS tt, coalesce(value->>'toCardinality', 'one') AS card FROM j, json_each(m, '$.model.relationships')),
colors AS (SELECT DISTINCT Color FROM Product
           UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM rel WHERE tt = 'Product' AND card = 'one')),
s AS (SELECT p.Color, sum(s.Amount) AS amt FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT c.Color, ncol.n, s.amt FROM colors c CROSS JOIN ncol LEFT JOIN s ON s.Color IS NOT DISTINCT FROM c.Color
ORDER BY c.Color NULLS FIRST

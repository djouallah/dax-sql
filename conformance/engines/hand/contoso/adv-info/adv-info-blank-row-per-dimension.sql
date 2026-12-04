-- On a Direct Lake model a table on the one side of a relationship has its blank row: VALUES counts
-- its keys and the blank row, DISTINCT its keys only. Which tables are read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
rel AS (SELECT value->>'toTable' AS tt, coalesce(value->>'toCardinality', 'one') AS card FROM j, json_each(m, '$.model.relationships')),
blank(t, b) AS (SELECT x, (EXISTS (SELECT 1 FROM rel WHERE tt = x AND card = 'one'))::INT FROM (VALUES ('Product'), ('Category'), ('Customer'), ('Date')) v(x)),
p AS (SELECT count(DISTINCT ProductKey) AS d FROM Product),
c AS (SELECT count(DISTINCT CategoryKey) AS d FROM Category),
cu AS (SELECT count(DISTINCT City) AS d FROM Customer),
dt AS (SELECT count(DISTINCT "Date") AS d FROM "Date")
SELECT (p.d + (SELECT b FROM blank WHERE t = 'Product')) - p.d,
       (c.d + (SELECT b FROM blank WHERE t = 'Category')) - c.d,
       (cu.d + (SELECT b FROM blank WHERE t = 'Customer')) - cu.d,
       (dt.d + (SELECT b FROM blank WHERE t = 'Date')) - dt.d
FROM p, c, cu, dt

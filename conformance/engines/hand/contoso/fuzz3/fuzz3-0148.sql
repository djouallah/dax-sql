-- Expressions, not measures: Scale's items leave them alone. The months times the smallest return of
-- Accessories (blank: none), blank rows dropped.
WITH s AS (SELECT * FROM (VALUES ('x2', 0), ('plus1', 1)) t(Scale, Ordinal)),
v AS (SELECT (SELECT count(DISTINCT "Month") FROM "Date")
  * (SELECT min(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
     WHERE c.Category = 'Accessories') AS m0)
SELECT s.Scale, v.m0 FROM s, v WHERE v.m0 IS NOT NULL

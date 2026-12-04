-- INTERSECT keeps the first table's values found in the colors, compared without case.
SELECT v FROM (VALUES ('red'), ('BLUE'), ('green')) t(v)
WHERE lower(v) IN (SELECT lower(Color) FROM Product)
ORDER BY lower(v)

-- Each calculation item x brand (Product's blank row too): SUM(Budget[Budget]) is no measure, the
-- items do not change it; Product does not reach Budget: the whole budget everywhere.
WITH ti AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YoY'), ('YoY %'), ('YTD'), ('MAT')) t(item)),
     b AS (SELECT Brand FROM Product UNION SELECT NULL),
     bud AS (SELECT sum(Budget)::DOUBLE AS v FROM Budget)
SELECT ti.item, b.Brand, bud.v FROM ti CROSS JOIN b CROSS JOIN bud WHERE bud.v IS NOT NULL

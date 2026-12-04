-- nothing filters the stores: their count for every year and brand. item has a blank row (promotion's
-- relationship to it does not rely on referential integrity), date_dim none (its relationships all do;
-- a constant does not make a ghost group appear)
SELECT y.d_year, b.i_brand, (SELECT NULLIF(COUNT(*), 0) FROM store) AS m0
FROM (SELECT DISTINCT d_year FROM date_dim) y
CROSS JOIN (SELECT DISTINCT i_brand FROM item UNION ALL SELECT NULL) b

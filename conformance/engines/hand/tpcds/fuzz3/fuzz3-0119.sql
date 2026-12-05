-- nothing filters the stores: their count for every year and brand. item has its blank row (Direct
-- Lake: the promotion relationship does not rely on integrity); date_dim none (its relationships all
-- do, and a constant does not make the ghost group of the sales with no date appear)
SELECT y.d_year, b.i_brand, (SELECT NULLIF(COUNT(*), 0) FROM store) AS m0
FROM (SELECT DISTINCT d_year FROM date_dim) y
CROSS JOIN (SELECT i_brand FROM item
      UNION SELECT NULL) b

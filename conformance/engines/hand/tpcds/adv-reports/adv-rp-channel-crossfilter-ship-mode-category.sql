-- Categories (and the total) under sm_type = EXPRESS: the catalog revenue through the ship mode, the
-- store revenue unfiltered (ship_mode does not reach store_sales); rows with a non-blank measure.
WITH r AS (SELECT DISTINCT i_category, false AS t FROM item UNION ALL SELECT NULL, true),
c AS (SELECT i_category, cs_ext_sales_price AS v FROM catalog_sales JOIN item ON cs_item_sk = i_item_sk
      JOIN ship_mode ON cs_ship_mode_sk = sm_ship_mode_sk WHERE sm_type = 'EXPRESS'),
s AS (SELECT i_category, ss_ext_sales_price AS v FROM store_sales JOIN item ON ss_item_sk = i_item_sk),
x AS (SELECT r.i_category, r.t,
        (SELECT sum(v) FROM c WHERE r.t OR c.i_category = r.i_category) AS crev,
        (SELECT sum(v) FROM s WHERE r.t OR s.i_category = r.i_category) AS srev FROM r)
SELECT * FROM x WHERE coalesce(crev, srev) IS NOT NULL
ORDER BY t DESC, lower(i_category) NULLS FIRST

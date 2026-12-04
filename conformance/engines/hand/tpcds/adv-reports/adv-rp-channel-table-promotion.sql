-- Promotion names and the total: store and catalog revenue, the promotion cost summed; rows with any non-blank.
WITH r AS (SELECT DISTINCT p_promo_name AS k, false AS t FROM promotion UNION ALL SELECT NULL, true),
s AS (SELECT p_promo_name AS k, ss_ext_sales_price AS v FROM store_sales JOIN promotion ON ss_promo_sk = p_promo_sk),
c AS (SELECT p_promo_name AS k, cs_ext_sales_price AS v FROM catalog_sales JOIN promotion ON cs_promo_sk = p_promo_sk),
x AS (SELECT r.k, r.t, (SELECT sum(v) FROM s WHERE r.t OR s.k = r.k) AS sv, (SELECT sum(v) FROM c WHERE r.t OR c.k = r.k) AS cv,
        (SELECT sum(p_cost) FROM promotion p WHERE r.t OR p.p_promo_name = r.k) AS cost FROM r)
SELECT * FROM x WHERE coalesce(sv, cv, cost) IS NOT NULL ORDER BY t DESC, lower(k) NULLS FIRST

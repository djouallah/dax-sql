-- Ship mode types and the total: catalog revenue per mode, the store
-- revenue (not filtered by ship_mode) on every row; rows with a non-blank measure.
WITH r AS (SELECT DISTINCT sm_type AS k, false AS t FROM ship_mode UNION ALL SELECT NULL, true),
c AS (SELECT sm_type AS k, cs_ext_sales_price AS v FROM catalog_sales JOIN ship_mode ON cs_ship_mode_sk = sm_ship_mode_sk),
st AS (SELECT sum(ss_ext_sales_price) AS v FROM store_sales),
x AS (SELECT r.k, r.t, (SELECT sum(v) FROM c WHERE r.t OR c.k = r.k) AS cv, st.v AS sv FROM r, st)
SELECT * FROM x WHERE coalesce(cv, sv) IS NOT NULL ORDER BY t DESC, lower(k) NULLS FIRST

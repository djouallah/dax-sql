-- Ship mode types and the total: catalog revenue per mode, the store
-- revenue (not filtered by ship_mode) on every row; rows with a non-blank measure.
-- Catalog rows whose ship mode key finds no row form the blank-type group (the ghost member): it shows
-- when it has catalog revenue, and there the store revenue (a table ship_mode does not reach) is blank.
WITH c AS (SELECT sm_type AS k, cs_ext_sales_price AS v FROM catalog_sales LEFT JOIN ship_mode ON cs_ship_mode_sk = sm_ship_mode_sk),
r AS (SELECT DISTINCT sm_type AS k, false AS t, false AS g FROM ship_mode
  UNION ALL SELECT NULL, false, true WHERE NOT EXISTS (SELECT 1 FROM ship_mode WHERE sm_type IS NULL)
  UNION ALL SELECT NULL, true, false),
st AS (SELECT sum(ss_ext_sales_price) AS v FROM store_sales),
x AS (SELECT r.k, r.t, r.g, (SELECT sum(v) FROM c WHERE r.t OR c.k IS NOT DISTINCT FROM r.k) AS cv, CASE WHEN NOT r.g THEN st.v END AS sv FROM r, st)
SELECT k, t, cv, sv FROM x WHERE coalesce(cv, sv) IS NOT NULL ORDER BY t DESC, lower(k) NULLS FIRST

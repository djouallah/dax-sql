-- per store state, item class and month: store sales, catalog quantity (the lowest over the education
-- statuses of a sum no status filters), catalog revenue. Direct Lake ghost members: a sale whose store, item or
-- date key finds no row is under a blank state, class or month. The ghost store's groups come from store sales
-- only (catalog sales do not reach store), and in them the catalog aggregates are blank.
WITH ss AS (
  SELECT s.s_state, i.i_class, d.d_moy, s.s_store_sk IS NULL AS ghost, COUNT(*) AS n
  FROM store_sales ss
  LEFT JOIN store s ON s.s_store_sk = ss.ss_store_sk
  LEFT JOIN item i ON i.i_item_sk = ss.ss_item_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  GROUP BY ALL
), cs AS (
  SELECT i.i_class, d.d_moy, SUM(cs.cs_quantity) AS qty, SUM(cs.cs_ext_sales_price) AS rev
  FROM catalog_sales cs
  LEFT JOIN item i ON i.i_item_sk = cs.cs_item_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  GROUP BY ALL
), real AS (
  -- the store table's states with every class and month a sale reaches (catalog sales are not filtered by store)
  SELECT st.s_state, k.i_class, k.d_moy
  FROM (SELECT DISTINCT s_state FROM store) st
  CROSS JOIN (SELECT i_class, d_moy FROM ss WHERE NOT ghost UNION SELECT i_class, d_moy FROM cs) k
)
SELECT r.s_state, r.i_class, r.d_moy, ss.n AS m0,
  CASE WHEN EXISTS (SELECT 1 FROM customer_demographics) THEN cs.qty END AS m1, cs.rev AS m2
FROM real r
LEFT JOIN ss ON NOT ss.ghost AND ss.s_state IS NOT DISTINCT FROM r.s_state AND ss.i_class IS NOT DISTINCT FROM r.i_class AND ss.d_moy IS NOT DISTINCT FROM r.d_moy
LEFT JOIN cs ON cs.i_class IS NOT DISTINCT FROM r.i_class AND cs.d_moy IS NOT DISTINCT FROM r.d_moy
WHERE ss.n IS NOT NULL OR cs.qty IS NOT NULL OR cs.rev IS NOT NULL
UNION ALL
SELECT NULL, i_class, d_moy, n, NULL, NULL FROM ss WHERE ghost

-- per promotion and store: m0 = 0 when the promotion has no catalog sales, else the count of customer states (never
-- blank, so every promotion x store); m1: in the year -1, round(twice the store revenue of the year's dates a year back
-- plus the store profit, 2), blank when both are; m2: store revenue a year back from every date. A sale with
-- no (or an unknown) store or promotion is that table's Direct Lake ghost member: a blank state and name, or promotion
-- name, a group only where store revenue (m1, m2) has rows; there m0 (an IF on catalog quantity) is blank. When the
-- dimension has real blank names, its ghost joins that group (no separate ghost row, and m0 is computed there).
WITH ly AS (
  SELECT DISTINCT d.d_date_sk_1 AS sk
  FROM (SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM date_dim
        UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM date_dim WHERE d_date = last_day(d_date)) x
  JOIN date_dim d ON d.d_date = x.dt
), r AS (
  SELECT ss.ss_promo_sk, ss.ss_store_sk, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss WHERE ss.ss_sold_date_sk IN (SELECT sk FROM ly)
  GROUP BY ALL
), r2 AS (
  SELECT p.p_promo_name, st.s_state, st.s_store_name, SUM(r.rev) AS rev
  FROM r LEFT JOIN promotion p ON p.p_promo_sk = r.ss_promo_sk LEFT JOIN store st ON st.s_store_sk = r.ss_store_sk
  GROUP BY ALL
), ly1 AS (
  SELECT DISTINCT d.d_date_sk_1 AS sk
  FROM (SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM date_dim WHERE d_year = -1
        UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM date_dim WHERE d_year = -1 AND d_date = last_day(d_date)) x
  JOIN date_dim d ON d.d_date = x.dt
), y AS (
  SELECT p.p_promo_name, st.s_state, st.s_store_name,
    SUM(ss.ss_ext_sales_price) FILTER (WHERE ss.ss_sold_date_sk IN (SELECT sk FROM ly1)) AS sp,
    SUM(ss.ss_net_profit) FILTER (WHERE d.d_year = -1) AS np
  FROM store_sales ss LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  LEFT JOIN promotion p ON p.p_promo_sk = ss.ss_promo_sk LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
  GROUP BY ALL
), cq AS (
  SELECT DISTINCT p.p_promo_name, TRUE AS sold
  FROM catalog_sales cs LEFT JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk
  WHERE cs.cs_quantity IS NOT NULL
)
SELECT p.p_promo_name, st.s_state, st.s_store_name,
  CASE WHEN p.ghost OR st.ghost THEN NULL WHEN cq.sold IS NULL THEN 0 ELSE (SELECT COUNT(DISTINCT ca_state) + MAX(CASE WHEN ca_state IS NULL THEN 1 ELSE 0 END) FROM customer_address) END AS m0,
  CASE WHEN y.sp IS NOT NULL OR y.np IS NOT NULL THEN ROUND(COALESCE(y.sp * 2, 0) + COALESCE(y.np, 0), 2) END AS m1, r2.rev AS m2
FROM (SELECT DISTINCT p_promo_name, FALSE AS ghost FROM promotion
      UNION ALL SELECT NULL, TRUE WHERE NOT EXISTS (SELECT 1 FROM promotion WHERE p_promo_name IS NULL)) p
CROSS JOIN (SELECT DISTINCT s_state, s_store_name, FALSE AS ghost FROM store
      UNION ALL SELECT NULL, NULL, TRUE WHERE NOT EXISTS (SELECT 1 FROM store WHERE s_state IS NULL AND s_store_name IS NULL)) st
LEFT JOIN cq ON cq.p_promo_name IS NOT DISTINCT FROM p.p_promo_name
LEFT JOIN y ON y.p_promo_name IS NOT DISTINCT FROM p.p_promo_name AND y.s_state IS NOT DISTINCT FROM st.s_state AND y.s_store_name IS NOT DISTINCT FROM st.s_store_name
LEFT JOIN r2 ON r2.p_promo_name IS NOT DISTINCT FROM p.p_promo_name AND r2.s_state IS NOT DISTINCT FROM st.s_state AND r2.s_store_name IS NOT DISTINCT FROM st.s_store_name
WHERE NOT (p.ghost OR st.ghost) OR y.sp IS NOT NULL OR y.np IS NOT NULL OR r2.rev IS NOT NULL

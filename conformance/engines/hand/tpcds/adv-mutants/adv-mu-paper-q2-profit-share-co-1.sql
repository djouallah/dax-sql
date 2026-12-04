WITH f AS (
  SELECT i.i_category, ss.ss_net_profit
  FROM store_sales ss
  JOIN customer_address ca ON ca.ca_address_sk = ss.ss_addr_sk AND lower(ca.ca_state) = 'co'
  JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk AND lower(cd.cd_education_status) = 'advanced degree'
  JOIN store s ON s.s_store_sk = ss.ss_store_sk AND lower(s.s_manager) IN ('brian moss', 'brett yates')
  JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk AND d.d_year = 2026
  JOIN item i ON i.i_item_sk = ss.ss_item_sk
  WHERE ss.cache_buster < 2
), t AS (SELECT SUM(ss_net_profit) AS tot FROM f)
SELECT i_category, SUM(ss_net_profit) / NULLIF((SELECT tot FROM t), 0) AS share
FROM f GROUP BY ALL
HAVING share IS NOT NULL
ORDER BY share DESC, i_category

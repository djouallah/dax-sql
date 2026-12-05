-- per category and quarter number (every pair: m1, the count of education statuses, is never blank):
-- catalog rows over store profit (all promotions). A sale with no (or an unknown) date is the date's Direct Lake ghost
-- member: a blank quarter, a group only where catalog rows or store profit have rows; there m1 (demographics, which
-- do not reach date_dim) is blank
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity)
WITH c AS (
  SELECT i.i_category, d.d_qoy, COUNT(*) AS n
  FROM catalog_sales cs JOIN item i ON i.i_item_sk = cs.cs_item_sk LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  GROUP BY ALL
), s AS (
  SELECT i.i_category, d.d_qoy, SUM(ss.ss_net_profit) AS np
  FROM store_sales ss JOIN item i ON i.i_item_sk = ss.ss_item_sk LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  GROUP BY ALL
)
SELECT k.i_category, q.d_qoy, c.n / NULLIF(s.np, 0) AS m0,
  CASE WHEN q.ghost THEN NULL ELSE (SELECT COUNT(DISTINCT cd_education_status) + MAX(CASE WHEN cd_education_status IS NULL THEN 1 ELSE 0 END) FROM customer_demographics) END AS m1
FROM (SELECT DISTINCT i_category FROM item UNION SELECT NULL) k CROSS JOIN (SELECT DISTINCT d_qoy, FALSE AS ghost FROM date_dim UNION ALL SELECT NULL, TRUE) q
LEFT JOIN c ON c.i_category IS NOT DISTINCT FROM k.i_category AND c.d_qoy IS NOT DISTINCT FROM q.d_qoy
LEFT JOIN s ON s.i_category IS NOT DISTINCT FROM k.i_category AND s.d_qoy IS NOT DISTINCT FROM q.d_qoy
WHERE NOT q.ghost OR c.n / NULLIF(s.np, 0) IS NOT NULL

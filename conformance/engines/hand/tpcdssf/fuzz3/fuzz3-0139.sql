-- tpcdssf (Direct Lake): store has no blank row; sales whose key finds no dimension row are that
-- dimension's ghost member (every column blank).
-- SUMMARIZE over catalog_sales: a group's context is its catalog_sales rows, which reach
-- store_sales only through the dimensions both share (item, promotion, billing address and
-- demographics, date): a store sale counts when its dimension rows are those of one of the group's
-- catalog sales (a ghost meets a ghost). m0: the stores are not filtered, every city joined by ",".
-- m1: 0 with no such store sale, else the distinct customers of those keys in PARALLELPERIOD(-1 year)
-- of the group's dates
WITH c AS (
  SELECT cd.cd_education_status, i.i_class, d.d_date,
    i.i_item_sk AS k_item, p.p_promo_sk AS k_promo, ca.ca_address_sk AS k_addr, cd.cd_demo_sk AS k_cd, d.d_date_sk_1 AS k_date
  FROM catalog_sales cs
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  LEFT JOIN item i ON i.i_item_sk = cs.cs_item_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  LEFT JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk
  LEFT JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk
), s AS (
  SELECT ss.ss_net_profit, ss.ss_customer_sk, d.d_date,
    i.i_item_sk AS k_item, p.p_promo_sk AS k_promo, ca.ca_address_sk AS k_addr, cd.cd_demo_sk AS k_cd, d.d_date_sk_1 AS k_date
  FROM store_sales ss
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk
  LEFT JOIN item i ON i.i_item_sk = ss.ss_item_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  LEFT JOIN promotion p ON p.p_promo_sk = ss.ss_promo_sk
  LEFT JOIN customer_address ca ON ca.ca_address_sk = ss.ss_addr_sk
), grp AS (
  SELECT cd_education_status, i_class,
    date_trunc('year', MIN(d_date) - INTERVAL 1 YEAR)::DATE AS lo,
    (date_trunc('year', MAX(d_date) - INTERVAL 1 YEAR) + INTERVAL 1 YEAR - INTERVAL 1 DAY)::DATE AS hi
  FROM c GROUP BY ALL
), k5 AS (
  SELECT DISTINCT cd_education_status, i_class, k_item, k_promo, k_addr, k_cd, k_date FROM c
), np AS (
  SELECT k.cd_education_status, k.i_class, SUM(s.ss_net_profit) AS np
  FROM k5 k JOIN s ON s.k_item IS NOT DISTINCT FROM k.k_item AND s.k_promo IS NOT DISTINCT FROM k.k_promo
    AND s.k_addr IS NOT DISTINCT FROM k.k_addr AND s.k_cd IS NOT DISTINCT FROM k.k_cd AND s.k_date IS NOT DISTINCT FROM k.k_date
  GROUP BY ALL
), k4 AS (
  SELECT DISTINCT k.cd_education_status, k.i_class, k_item, k_promo, k_addr, k_cd
  FROM k5 k SEMI JOIN np ON np.cd_education_status IS NOT DISTINCT FROM k.cd_education_status AND np.i_class IS NOT DISTINCT FROM k.i_class
), dc AS (
  SELECT k.cd_education_status, k.i_class, COUNT(DISTINCT s.ss_customer_sk) + MAX((s.ss_customer_sk IS NULL)::INT) AS dc
  FROM k4 k
  JOIN grp ON grp.cd_education_status IS NOT DISTINCT FROM k.cd_education_status AND grp.i_class IS NOT DISTINCT FROM k.i_class
  JOIN s ON s.k_item IS NOT DISTINCT FROM k.k_item AND s.k_promo IS NOT DISTINCT FROM k.k_promo
    AND s.k_addr IS NOT DISTINCT FROM k.k_addr AND s.k_cd IS NOT DISTINCT FROM k.k_cd
    AND s.d_date BETWEEN grp.lo AND grp.hi
  GROUP BY ALL
)
SELECT grp.cd_education_status, grp.i_class,
  (SELECT SUM(LENGTH(COALESCE(s_city, ''))) + COUNT(*) - 1 FROM (SELECT DISTINCT s_city FROM store)) AS m0,
  CASE WHEN np.np IS NULL THEN 0 ELSE dc.dc END AS m1
FROM grp
LEFT JOIN np ON np.cd_education_status IS NOT DISTINCT FROM grp.cd_education_status AND np.i_class IS NOT DISTINCT FROM grp.i_class
LEFT JOIN dc ON dc.cd_education_status IS NOT DISTINCT FROM grp.cd_education_status AND dc.i_class IS NOT DISTINCT FROM grp.i_class

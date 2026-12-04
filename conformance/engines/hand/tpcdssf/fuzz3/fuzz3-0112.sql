-- SUMMARIZE over store_sales: a group's context is its store_sales rows, which reach catalog_sales
-- only through the dimensions both share (item, promotion, address, demographics, date): a catalog
-- sale counts when the dimension rows its keys find are those of one of the group's store sales (a
-- key that finds no row is the dimension's ghost member, the same for both tables). m0 sums over the
-- states of the group's stores: 0 with no such catalog sale, else the larger of that catalog quantity
-- a year back and the group's stores (COUNTROWS('store') is no measure: no context transition).
-- A group of sales whose store finds no row (the ghost store, blank city): SUMX does not iterate the
-- ghost (its body is an IF), so m0 is blank. m1: the group's profit over itself, REMOVEFILTERS('item')
-- leaving the store_sales rows in place.
WITH g AS (
  SELECT s.s_city, i.i_color, s.s_state, s.s_store_sk, d.d_date, ss.ss_net_profit,
    i.i_item_sk AS k_item, p.p_promo_sk AS k_promo, a.ca_address_sk AS k_addr, cd.cd_demo_sk AS k_cdemo,
    d.d_date_sk_1 AS k_date
  FROM store_sales ss
  LEFT JOIN store s ON s.s_store_sk = ss.ss_store_sk
  LEFT JOIN item i ON i.i_item_sk = ss.ss_item_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  LEFT JOIN promotion p ON p.p_promo_sk = ss.ss_promo_sk
  LEFT JOIN customer_address a ON a.ca_address_sk = ss.ss_addr_sk
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk
), c AS (
  SELECT cs.cs_ext_sales_price, cs.cs_quantity, d.d_date,
    i.i_item_sk AS k_item, p.p_promo_sk AS k_promo, a.ca_address_sk AS k_addr, cd.cd_demo_sk AS k_cdemo,
    d.d_date_sk_1 AS k_date
  FROM catalog_sales cs
  LEFT JOIN item i ON i.i_item_sk = cs.cs_item_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  LEFT JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk
  LEFT JOIN customer_address a ON a.ca_address_sk = cs.cs_bill_addr_sk
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
), grp AS (
  SELECT s_city, i_color, SUM(ss_net_profit) AS pr FROM g GROUP BY ALL
), k4 AS (
  SELECT DISTINCT s_city, i_color, k_item, k_promo, k_addr, k_cdemo FROM g
), k5 AS (
  SELECT DISTINCT s_city, i_color, k_item, k_promo, k_addr, k_cdemo, k_date FROM g
), x AS (
  SELECT k.s_city, k.i_color, MAX(c.cs_ext_sales_price) AS mx
  FROM k5 k JOIN c ON c.k_item IS NOT DISTINCT FROM k.k_item
    AND c.k_promo IS NOT DISTINCT FROM k.k_promo
    AND c.k_addr IS NOT DISTINCT FROM k.k_addr
    AND c.k_cdemo IS NOT DISTINCT FROM k.k_cdemo
    AND c.k_date IS NOT DISTINCT FROM k.k_date
  GROUP BY ALL
), ly AS (
  SELECT k.s_city, k.i_color, SUM(c.cs_quantity) AS q
  FROM k4 k
  JOIN x ON x.s_city IS NOT DISTINCT FROM k.s_city AND x.i_color IS NOT DISTINCT FROM k.i_color
  JOIN c ON c.k_item IS NOT DISTINCT FROM k.k_item
    AND c.k_promo IS NOT DISTINCT FROM k.k_promo
    AND c.k_addr IS NOT DISTINCT FROM k.k_addr
    AND c.k_cdemo IS NOT DISTINCT FROM k.k_cdemo
  WHERE (c.d_date + INTERVAL 1 YEAR)::DATE IN (SELECT g2.d_date FROM g g2 WHERE g2.s_city IS NOT DISTINCT FROM k.s_city AND g2.i_color IS NOT DISTINCT FROM k.i_color)
  GROUP BY ALL
), st AS (
  SELECT DISTINCT s_city, i_color, s_state FROM g WHERE s_store_sk IS NOT NULL
), tot AS (
  SELECT s_city, i_color, NULLIF(COUNT(DISTINCT s_store_sk), 0) AS n FROM g GROUP BY ALL
)
SELECT grp.s_city, grp.i_color,
  -- the same for each of the group's states
  CASE WHEN x.mx IS NULL THEN 0 WHEN COALESCE(ly.q, 0) >= COALESCE(tot.n, 0) THEN COALESCE(ly.q, tot.n) ELSE tot.n END
    * NULLIF((SELECT COUNT(*) FROM st WHERE st.s_city IS NOT DISTINCT FROM grp.s_city AND st.i_color IS NOT DISTINCT FROM grp.i_color), 0) AS m0,
  grp.pr / NULLIF(grp.pr, 0) AS m1
FROM grp
LEFT JOIN x ON x.s_city IS NOT DISTINCT FROM grp.s_city AND x.i_color IS NOT DISTINCT FROM grp.i_color
LEFT JOIN ly ON ly.s_city IS NOT DISTINCT FROM grp.s_city AND ly.i_color IS NOT DISTINCT FROM grp.i_color
LEFT JOIN tot ON tot.s_city IS NOT DISTINCT FROM grp.s_city AND tot.i_color IS NOT DISTINCT FROM grp.i_color

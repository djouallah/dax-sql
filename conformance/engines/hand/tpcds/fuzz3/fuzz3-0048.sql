-- every year x category: catalog profit. Direct Lake: item has a blank row (VALUES holds it, no sale reaches it);
-- date_dim's VALUES holds no blank row (sales whose date key finds no row are in no year)
WITH np AS (
  SELECT d.d_year, i.i_category, SUM(cs.cs_net_profit) AS np
  FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk JOIN item i ON i.i_item_sk = cs.cs_item_sk
  GROUP BY ALL
), y AS (SELECT DISTINCT d_year FROM date_dim), c AS (SELECT DISTINCT i_category FROM item UNION SELECT NULL)
SELECT y.d_year, c.i_category, np.np AS m0
FROM y CROSS JOIN c
LEFT JOIN np ON np.d_year = y.d_year AND np.i_category IS NOT DISTINCT FROM c.i_category

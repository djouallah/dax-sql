-- every color x quarter number: catalog revenue. Direct Lake: item has a blank row (VALUES holds it, no sale
-- reaches it); date_dim's VALUES holds no blank row (sales whose date key finds no row are in no quarter)
WITH r AS (
  SELECT i.i_color, d.d_qoy, SUM(cs.cs_ext_sales_price) AS rev
  FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk JOIN item i ON i.i_item_sk = cs.cs_item_sk
  GROUP BY ALL
), c AS (SELECT DISTINCT i_color FROM item UNION SELECT NULL), q AS (SELECT DISTINCT d_qoy FROM date_dim)
SELECT c.i_color, q.d_qoy, r.rev AS m0
FROM c CROSS JOIN q
LEFT JOIN r ON r.i_color IS NOT DISTINCT FROM c.i_color AND r.d_qoy = q.d_qoy

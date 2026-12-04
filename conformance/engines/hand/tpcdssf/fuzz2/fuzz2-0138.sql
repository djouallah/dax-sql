-- promotion names from "anti" up (the ghost promotion, a catalog sale with no promotion row, fails >=); per brand
-- and marital status (every pair: 0 when there is no catalog quantity, so never blank; item has a blank row, Direct
-- Lake: the promotion relationship does not rely on integrity; no ghost demographics group, its IF is blank there):
-- catalog profit, or 0
WITH c AS (
  SELECT i.i_brand, cd.cd_marital_status, SUM(cs.cs_quantity) AS q, SUM(cs.cs_net_profit) AS np
  FROM catalog_sales cs JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk AND p.p_promo_name >= 'anti'
  JOIN item i ON i.i_item_sk = cs.cs_item_sk
  JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  GROUP BY ALL
), b AS (
  SELECT DISTINCT false AS blank, i_brand FROM item UNION ALL SELECT true, NULL
), m AS (
  SELECT DISTINCT cd_marital_status FROM customer_demographics
)
SELECT b.i_brand, m.cd_marital_status, CASE WHEN c.q IS NULL THEN 0 ELSE COALESCE(c.np, 0) END AS m0
FROM b CROSS JOIN m
LEFT JOIN c ON NOT b.blank AND c.i_brand = b.i_brand AND c.cd_marital_status = m.cd_marital_status

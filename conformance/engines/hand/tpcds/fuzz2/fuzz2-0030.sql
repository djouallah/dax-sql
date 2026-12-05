-- per customer state, ship mode type and store city:
-- m0: the item categories (no filter reaches item) / catalog quantity of non-single bill customers
-- m1: store net profit
-- (the dimensions' values make the groups; a sale with no or an unknown address, ship mode or store counts
-- under the blank one, a group of its own: the ghost member. In the ghost city m0 is blank: its numerator
-- and denominator do not reach the store)
WITH cs AS (
  SELECT ca.ca_state, sm.sm_type, SUM(cs.cs_quantity) AS qty
  FROM catalog_sales cs
  LEFT JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk
  LEFT JOIN ship_mode sm ON sm.sm_ship_mode_sk = cs.cs_ship_mode_sk
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  WHERE COALESCE(cd.cd_marital_status, '') <> 'S'
  GROUP BY ALL
), ss AS (
  SELECT ca.ca_state, st.s_city, SUM(ss.ss_net_profit) AS np
  FROM store_sales ss
  LEFT JOIN customer_address ca ON ca.ca_address_sk = ss.ss_addr_sk
  LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
  GROUP BY ALL
), cats AS (
  SELECT COUNT(DISTINCT i_category) + MAX(CASE WHEN i_category IS NULL THEN 1 ELSE 0 END) AS n FROM item
)
SELECT * FROM (
SELECT a.ca_state, t.sm_type, c.s_city, CASE WHEN NOT c.ghost THEN cats.n / NULLIF(cs.qty, 0) END AS m0, ss.np AS m1
FROM (
  SELECT DISTINCT ca_state FROM customer_address
  UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM store_sales WHERE ss_addr_sk IS NULL OR ss_addr_sk NOT IN (SELECT ca_address_sk FROM customer_address))
    OR EXISTS (SELECT 1 FROM catalog_sales WHERE cs_bill_addr_sk IS NULL OR cs_bill_addr_sk NOT IN (SELECT ca_address_sk FROM customer_address)
      OR cs_ship_addr_sk IS NULL OR cs_ship_addr_sk NOT IN (SELECT ca_address_sk FROM customer_address))
) a
CROSS JOIN (
  -- no ghost ship mode: m0's numerator does not reach it (blank in the ghost), store_sales does not either
  SELECT DISTINCT sm_type FROM ship_mode
) t
CROSS JOIN (
  SELECT DISTINCT s_city, false AS ghost FROM store
  UNION SELECT NULL, true WHERE EXISTS (SELECT 1 FROM store_sales WHERE ss_store_sk IS NULL OR ss_store_sk NOT IN (SELECT s_store_sk FROM store))
) c
CROSS JOIN cats
LEFT JOIN cs ON cs.ca_state IS NOT DISTINCT FROM a.ca_state AND cs.sm_type IS NOT DISTINCT FROM t.sm_type
LEFT JOIN ss ON ss.ca_state IS NOT DISTINCT FROM a.ca_state AND ss.s_city IS NOT DISTINCT FROM c.s_city
) WHERE m0 IS NOT NULL OR m1 IS NOT NULL

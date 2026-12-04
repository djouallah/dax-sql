-- per customer state, ship mode type and store city:
-- m0: the item categories (no filter reaches item) / catalog quantity of non-single bill customers
--     (a sale whose demographics key finds no row passes <> "S")
-- m1: store net profit
-- Direct Lake ghost members: a sale whose address key finds no row counts under the blank state (with the
-- addresses whose state is blank). A catalog sale whose ship mode finds no row makes a ghost type: there the
-- item count and the store profit (tables that do not reach ship_mode) are blank, so no row. A store sale whose
-- store finds no row makes a ghost city: there m0 (an item count, then catalog sales: neither reaches store)
-- is blank and m1 is the profit of those sales, for each real ship mode type.
WITH cs AS (
  SELECT ca.ca_state, sm.sm_type, SUM(cs.cs_quantity) AS qty
  FROM catalog_sales cs
  LEFT JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk
  JOIN ship_mode sm ON sm.sm_ship_mode_sk = cs.cs_ship_mode_sk
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  WHERE COALESCE(cd.cd_marital_status, '') <> 'S'
  GROUP BY ALL
), ss AS (
  SELECT ca.ca_state, st.s_city, st.s_store_sk IS NULL AS ghost, SUM(ss.ss_net_profit) AS np
  FROM store_sales ss
  LEFT JOIN customer_address ca ON ca.ca_address_sk = ss.ss_addr_sk
  LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
  GROUP BY ALL
), cats AS (
  SELECT COUNT(DISTINCT i_category) + MAX(CASE WHEN i_category IS NULL THEN 1 ELSE 0 END) AS n FROM item
), states AS (
  SELECT DISTINCT ca_state FROM customer_address
  UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM store_sales WHERE ss_addr_sk IS NULL OR ss_addr_sk NOT IN (SELECT ca_address_sk FROM customer_address))
    OR EXISTS (SELECT 1 FROM catalog_sales WHERE cs_bill_addr_sk IS NULL OR cs_bill_addr_sk NOT IN (SELECT ca_address_sk FROM customer_address))
), types AS (SELECT DISTINCT sm_type FROM ship_mode)
SELECT a.ca_state, t.sm_type, c.s_city, cats.n / NULLIF(cs.qty, 0) AS m0, ss.np AS m1
FROM states a
CROSS JOIN types t
CROSS JOIN (SELECT DISTINCT s_city FROM store) c
CROSS JOIN cats
LEFT JOIN cs ON cs.ca_state IS NOT DISTINCT FROM a.ca_state AND cs.sm_type IS NOT DISTINCT FROM t.sm_type
LEFT JOIN ss ON NOT ss.ghost AND ss.ca_state IS NOT DISTINCT FROM a.ca_state AND ss.s_city IS NOT DISTINCT FROM c.s_city
WHERE cs.qty IS NOT NULL OR ss.np IS NOT NULL
UNION ALL
SELECT ss.ca_state, t.sm_type, NULL, NULL, ss.np
FROM ss CROSS JOIN types t WHERE ss.ghost AND ss.np IS NOT NULL

-- Customer states: store revenue (ss_addr_sk), catalog revenue by the bill-to and by the ship-to address.
-- Fact rows whose address key finds no address row are in the blank-state group (the ghost member).
WITH s AS (SELECT ca_state, sum(ss_ext_sales_price) AS v FROM store_sales LEFT JOIN customer_address ON ss_addr_sk = ca_address_sk GROUP BY ALL),
b AS (SELECT ca_state, sum(cs_ext_sales_price) AS v FROM catalog_sales LEFT JOIN customer_address ON cs_bill_addr_sk = ca_address_sk GROUP BY ALL),
p AS (SELECT ca_state, sum(cs_ext_sales_price) AS v FROM catalog_sales LEFT JOIN customer_address ON cs_ship_addr_sk = ca_address_sk GROUP BY ALL),
k AS (SELECT ca_state FROM s UNION SELECT ca_state FROM b UNION SELECT ca_state FROM p)
SELECT k.ca_state, s.v, b.v, p.v FROM k LEFT JOIN s ON s.ca_state IS NOT DISTINCT FROM k.ca_state
  LEFT JOIN b ON b.ca_state IS NOT DISTINCT FROM k.ca_state LEFT JOIN p ON p.ca_state IS NOT DISTINCT FROM k.ca_state
WHERE coalesce(s.v, b.v, p.v) IS NOT NULL ORDER BY lower(k.ca_state) NULLS FIRST

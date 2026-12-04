-- Customer states: store revenue (ss_addr_sk), catalog revenue by the bill-to and by the ship-to address.
WITH k AS (SELECT DISTINCT ca_state FROM customer_address),
s AS (SELECT ca_state, sum(ss_ext_sales_price) AS v FROM store_sales JOIN customer_address ON ss_addr_sk = ca_address_sk GROUP BY ALL),
b AS (SELECT ca_state, sum(cs_ext_sales_price) AS v FROM catalog_sales JOIN customer_address ON cs_bill_addr_sk = ca_address_sk GROUP BY ALL),
p AS (SELECT ca_state, sum(cs_ext_sales_price) AS v FROM catalog_sales JOIN customer_address ON cs_ship_addr_sk = ca_address_sk GROUP BY ALL)
SELECT k.ca_state, s.v, b.v, p.v FROM k LEFT JOIN s USING (ca_state) LEFT JOIN b USING (ca_state) LEFT JOIN p USING (ca_state)
WHERE coalesce(s.v, b.v, p.v) IS NOT NULL ORDER BY lower(k.ca_state) NULLS FIRST

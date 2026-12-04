WITH b AS (SELECT ca.ca_state, SUM(cs.cs_ext_sales_price) AS rev FROM catalog_sales cs JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk GROUP BY ALL),
     s AS (SELECT ca.ca_state, SUM(cs.cs_ext_sales_price) AS rev FROM catalog_sales cs JOIN customer_address ca ON ca.ca_address_sk = cs.cs_ship_addr_sk GROUP BY ALL)
SELECT COALESCE(b.ca_state, s.ca_state) AS st, b.rev, s.rev
FROM b FULL JOIN s ON s.ca_state = b.ca_state
ORDER BY st

-- sales whose (bill or ship) address key finds no row are the ghost member: the blank state
WITH b AS (SELECT ca.ca_state, SUM(cs.cs_ext_sales_price) AS rev FROM catalog_sales cs LEFT JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk GROUP BY ALL),
     s AS (SELECT ca.ca_state, SUM(cs.cs_ext_sales_price) AS rev FROM catalog_sales cs LEFT JOIN customer_address ca ON ca.ca_address_sk = cs.cs_ship_addr_sk GROUP BY ALL)
SELECT COALESCE(b.ca_state, s.ca_state) AS st, b.rev, s.rev
FROM b FULL JOIN s ON s.ca_state IS NOT DISTINCT FROM b.ca_state
ORDER BY st NULLS FIRST

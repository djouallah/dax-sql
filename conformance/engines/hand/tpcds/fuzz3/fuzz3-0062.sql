-- the billing states catalog sales reach (sales whose address is missing: the ghost state, blank), their profit,
-- and the stores' cities (unfiltered) times the quarters of the group's sales (SUMMARIZE filters the group's
-- catalog sales, and so their dates; Direct Lake: a sale whose date is missing adds no blank quarter)
SELECT ca.ca_state, SUM(cs.cs_net_profit) AS m0,
  NULLIF((SELECT COUNT(DISTINCT s_city) FROM store) * COUNT(DISTINCT d.d_qoy), 0) AS m1
FROM catalog_sales cs LEFT JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk
LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
GROUP BY ALL

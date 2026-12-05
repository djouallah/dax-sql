-- sales whose page or ship mode key finds no row are that table's ghost member: a group with blank columns
SELECT cp.cp_type, sm.sm_type, SUM(cs.cs_ext_sales_price) AS Revenue, SUM(cs.cs_net_profit) AS Profit
FROM catalog_sales cs LEFT JOIN catalog_page cp ON cp.cp_catalog_page_sk = cs.cs_catalog_page_sk
LEFT JOIN ship_mode sm ON sm.sm_ship_mode_sk = cs.cs_ship_mode_sk
GROUP BY ALL
ORDER BY cp.cp_type NULLS FIRST, sm.sm_type NULLS FIRST

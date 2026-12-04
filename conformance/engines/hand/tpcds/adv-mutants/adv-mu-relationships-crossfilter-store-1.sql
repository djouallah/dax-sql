SELECT i.i_category, d.d_year, count(DISTINCT ss.ss_store_sk) AS sold, SUM(ss.ss_ext_sales_price) AS rev
FROM store_sales ss JOIN item i ON i.i_item_sk = ss.ss_item_sk JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
GROUP BY ALL
ORDER BY i.i_category, d.d_year

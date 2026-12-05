-- sales whose item key finds no item row are item's blank row, those whose date key finds no date row the date's ghost
-- member: groups with blank columns. COUNTROWS(store) counts the store rows the group's sales reach
SELECT i.i_category, d.d_year, count(DISTINCT st.s_store_sk) AS sold, SUM(ss.ss_ext_sales_price) AS rev
FROM store_sales ss LEFT JOIN item i ON i.i_item_sk = ss.ss_item_sk LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
GROUP BY ALL
ORDER BY i.i_category NULLS FIRST, d.d_year NULLS FIRST

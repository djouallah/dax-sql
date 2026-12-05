-- 2026 revenue by (state, city), largest first. The year filter fails on the date ghost member; fact rows
-- whose store key finds no store row form the store ghost member (blank state and city).
SELECT s_state, s_city, sum(ss_ext_sales_price) AS rev
FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
WHERE d_year = 2026
GROUP BY s_state, s_city
ORDER BY rev DESC NULLS LAST, lower(s_state) NULLS FIRST, lower(s_city) NULLS FIRST

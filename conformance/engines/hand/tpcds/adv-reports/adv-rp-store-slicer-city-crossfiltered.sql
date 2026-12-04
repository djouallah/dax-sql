-- TN store cities with Books or Music sales: their count of sales rows.
SELECT s_city, count(*)
FROM store_sales JOIN store ON ss_store_sk = s_store_sk JOIN item ON ss_item_sk = i_item_sk
WHERE s_state = 'TN' AND i_category IN ('Books', 'Music')
GROUP BY s_city
ORDER BY lower(s_city) NULLS FIRST

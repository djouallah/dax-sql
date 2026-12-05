-- State x category pairs whose store revenue is over 5000.
-- Sales whose store (item) key finds no store (item) are the ghost store (item): a blank state (category),
-- kept by FILTER when its sales pass the test.
SELECT s.s_state, i.i_category
FROM store_sales ss LEFT JOIN store s ON ss.ss_store_sk = s.s_store_sk LEFT JOIN item i ON ss.ss_item_sk = i.i_item_sk
GROUP BY ALL HAVING sum(ss.ss_ext_sales_price) > 5000
ORDER BY s.s_state NULLS FIRST, i.i_category NULLS FIRST

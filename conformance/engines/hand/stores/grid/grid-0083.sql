SELECT store_id, sum(sales_amount) FROM store_sales GROUP BY ROLLUP (store_id) ORDER BY store_id IS NULL, store_id

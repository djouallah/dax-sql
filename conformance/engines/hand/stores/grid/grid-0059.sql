SELECT item_id, sum(sales_amount) AS v FROM store_sales GROUP BY ROLLUP (item_id) ORDER BY item_id IS NULL, item_id

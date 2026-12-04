SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE (customer_id IS NULL OR customer_id = '') AND NOT (item_id IS NULL OR item_id = '') GROUP BY customer_id 

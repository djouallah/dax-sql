SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE true GROUP BY customer_id ORDER BY customer_id NULLS FIRST

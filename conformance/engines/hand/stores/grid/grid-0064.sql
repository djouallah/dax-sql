SELECT customer_id, item_id, sum(sales_amount) AS v FROM store_sales WHERE true GROUP BY customer_id, item_id 

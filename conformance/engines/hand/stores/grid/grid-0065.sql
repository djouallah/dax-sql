SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE coalesce(sales_amount, 0) = 50 GROUP BY customer_id 

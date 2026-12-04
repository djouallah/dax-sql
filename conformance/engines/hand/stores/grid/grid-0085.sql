SELECT customer_id, sales_amount, sum(sales_amount) FROM store_sales WHERE true GROUP BY customer_id, sales_amount

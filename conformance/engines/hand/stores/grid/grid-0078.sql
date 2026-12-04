SELECT customer_id, sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE true GROUP BY customer_id, sale_date_id 

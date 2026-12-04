SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE sale_id IN ('SS4', 'SS4') GROUP BY customer_id 

SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE NOT (coalesce(store_id, '') = 'S1') GROUP BY customer_id 

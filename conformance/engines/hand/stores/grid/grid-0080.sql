SELECT customer_id, sum(sales_amount) AS v FROM store_sales WHERE coalesce(store_id, '') = 'S1' AND sale_id IN ('SS1', 'SS1') GROUP BY customer_id 

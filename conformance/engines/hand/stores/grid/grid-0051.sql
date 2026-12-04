SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE NOT (coalesce(customer_id, '') = 'C1') AND coalesce(sales_amount, 0) < 50 GROUP BY sale_date_id 

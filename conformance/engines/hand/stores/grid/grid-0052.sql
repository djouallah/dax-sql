SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE coalesce(sale_id, '') <> 'SS5' OR NOT (coalesce(customer_id, '') = 'C1') GROUP BY sale_date_id 

SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE coalesce(sale_date_id, '') <> 'D2024a' GROUP BY sale_date_id 

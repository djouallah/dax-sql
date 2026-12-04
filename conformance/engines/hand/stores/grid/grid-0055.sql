SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE true GROUP BY sale_date_id HAVING sum(sales_amount) IS NOT NULL

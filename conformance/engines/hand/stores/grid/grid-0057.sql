SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales WHERE true GROUP BY sale_date_id ORDER BY v DESC NULLS LAST, sale_date_id NULLS FIRST

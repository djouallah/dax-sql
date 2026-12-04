SELECT sale_date_id, sum(sales_amount) AS v FROM store_sales GROUP BY ROLLUP (sale_date_id) ORDER BY sale_date_id IS NULL, sale_date_id

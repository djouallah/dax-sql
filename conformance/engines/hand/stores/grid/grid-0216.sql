SELECT o.customer_id, SUM(f.sales_amount) AS a, COUNT(DISTINCT o.customer_id) AS b FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id GROUP BY o.customer_id

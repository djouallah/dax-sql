SELECT o.customer_id, f.customer_id AS many_side, SUM(f.sales_amount) AS v FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id GROUP BY o.customer_id, f.customer_id

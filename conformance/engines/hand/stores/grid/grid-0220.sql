SELECT o.customer_id, SUM(f.sales_amount) AS v FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id WHERE o.region IS NULL OR o.region = '' GROUP BY o.customer_id

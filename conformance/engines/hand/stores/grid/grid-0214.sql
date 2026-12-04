SELECT o.region, f.store_id, SUM(f.sales_amount) AS v FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id GROUP BY o.region, f.store_id

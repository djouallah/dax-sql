SELECT f.store_id, COUNT(DISTINCT o.customer_id) AS v FROM store_sales f LEFT JOIN customers o ON f.customer_id = o.customer_id GROUP BY f.store_id

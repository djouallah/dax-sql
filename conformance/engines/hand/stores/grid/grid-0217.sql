SELECT o.customer_id, COUNT(DISTINCT o.customer_id) AS a, SUM(f.sales_amount) AS b FROM customers o LEFT JOIN store_sales f ON f.customer_id = o.customer_id GROUP BY o.customer_id

SELECT c.region, SUM(f.amount) FROM orders f LEFT JOIN customers c ON f.customer_id = c.customer_id WHERE FALSE GROUP BY c.region

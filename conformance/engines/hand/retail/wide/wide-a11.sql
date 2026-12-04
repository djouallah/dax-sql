SELECT c.region, SUM(f.amount) FROM orders f LEFT JOIN customers c ON f.customer_id = c.customer_id WHERE f.amount > 100 GROUP BY c.region

SELECT SUM(f.amount) FROM orders f JOIN customers c ON f.customer_id = c.customer_id WHERE c.region = 'EAST'

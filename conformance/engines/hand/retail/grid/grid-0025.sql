SELECT region, COUNT(*) AS v
FROM customers
WHERE NOT (customer_id = 'C4') OR region IS NOT NULL
GROUP BY region

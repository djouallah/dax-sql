SELECT region, COUNT(*) AS v
FROM customers
WHERE customer_id IN ('C4', 'C4')
GROUP BY region

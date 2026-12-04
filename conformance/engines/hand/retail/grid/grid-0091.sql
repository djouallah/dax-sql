SELECT amount, SUM(amount) AS v
FROM orders
GROUP BY ROLLUP (amount)
ORDER BY GROUPING(amount), amount

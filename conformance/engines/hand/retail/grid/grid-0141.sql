SELECT amount, SUM(amount) AS v FROM returns GROUP BY ROLLUP (amount) ORDER BY GROUPING(amount), amount

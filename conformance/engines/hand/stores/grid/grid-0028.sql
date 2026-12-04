SELECT region, COUNT(*) AS v FROM customers GROUP BY region ORDER BY v DESC, COALESCE(region, '')

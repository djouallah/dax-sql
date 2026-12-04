SELECT return_id, SUM(amount) AS v FROM returns GROUP BY return_id HAVING SUM(amount) IS NOT NULL

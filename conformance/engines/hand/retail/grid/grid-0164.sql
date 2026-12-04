SELECT return_id, COUNT(*) AS a, SUM(amount) AS b FROM returns GROUP BY return_id

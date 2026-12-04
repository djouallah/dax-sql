SELECT return_id, SUM(amount) AS a, COUNT(*) AS b FROM returns GROUP BY return_id

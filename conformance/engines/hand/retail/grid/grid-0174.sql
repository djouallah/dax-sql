SELECT return_id, SUM(amount) * 2 AS a, COALESCE(SUM(amount), 0) + 1 AS b, COALESCE(SUM(amount), 0) AS c FROM returns GROUP BY return_id

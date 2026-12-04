SELECT return_id, COUNT(*) * 2 AS a, COUNT(*) + 1 AS b, COUNT(*) AS c FROM returns GROUP BY return_id

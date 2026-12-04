SELECT return_id, v FROM (SELECT return_id, SUM(amount) AS v FROM returns GROUP BY return_id) WHERE COALESCE(v, 0) > 0

SELECT return_id, SUM(amount) AS v FROM returns GROUP BY return_id ORDER BY v DESC NULLS LAST, return_id NULLS FIRST

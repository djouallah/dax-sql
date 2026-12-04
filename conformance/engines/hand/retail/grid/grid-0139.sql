SELECT return_id, COUNT(*) AS v FROM returns GROUP BY return_id ORDER BY v DESC, return_id

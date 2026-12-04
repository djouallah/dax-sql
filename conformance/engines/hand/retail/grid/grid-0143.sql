SELECT return_id, CAST(COUNT(*) AS DOUBLE) / COUNT(*) AS r FROM returns GROUP BY return_id

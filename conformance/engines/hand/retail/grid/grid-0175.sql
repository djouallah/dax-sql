SELECT return_id, CASE WHEN s IS NULL THEN NULL WHEN s = 0 THEN 'NaN'::DOUBLE ELSE s::DOUBLE / s END AS r FROM (SELECT return_id, SUM(amount) AS s FROM returns GROUP BY return_id)

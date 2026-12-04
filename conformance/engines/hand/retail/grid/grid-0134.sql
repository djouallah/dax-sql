SELECT return_id, SUM(amount) AS v FROM returns WHERE amount IS NOT NULL OR COALESCE(return_id, '') <> 'R2' GROUP BY return_id

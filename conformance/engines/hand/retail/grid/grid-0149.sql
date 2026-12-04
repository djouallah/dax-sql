SELECT amount, COUNT(*) AS v FROM returns WHERE COALESCE(return_id, '') <> 'R2' GROUP BY amount

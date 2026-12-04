SELECT SUM(amount) AS v
FROM returns
WHERE return_id IS NOT NULL AND return_id <> ''

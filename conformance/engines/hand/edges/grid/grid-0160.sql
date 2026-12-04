-- a blank brand is not 'Fabrikam', so kept
SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE t.Brand IS NULL OR lower(t.Brand) <> lower('Fabrikam')
GROUP BY t."Date"

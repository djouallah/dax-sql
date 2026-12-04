SELECT SUM(t.Target) AS v FROM Target AS t
WHERE t.Brand IS NULL OR lower(t.Brand) <> lower('Ünïcorn')

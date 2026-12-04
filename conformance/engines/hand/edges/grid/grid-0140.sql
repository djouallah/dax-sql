-- one row: total for Brand = "Ünïcorn" (case-insensitive)
SELECT (SELECT SUM(t.Target) FROM Target AS t WHERE lower(t.Brand) = lower('Ünïcorn')) AS v

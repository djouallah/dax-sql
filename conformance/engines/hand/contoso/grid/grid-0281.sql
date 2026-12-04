SELECT (SELECT sum(Qty) FROM Sales WHERE coalesce(Amount, 0) >= 20 AND coalesce(Amount, 0) <= 50) AS v

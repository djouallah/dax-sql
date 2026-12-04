SELECT (SELECT nullif(count(*), 0) FROM Sales), (SELECT max(Target) FROM Target), (SELECT min(Discount) FROM Sales)

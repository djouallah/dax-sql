-- Colors kept by the FILTER (case-insensitive = and IN), with their product counts; empty counts dropped.
SELECT Color, count(*)
FROM Product
WHERE lower(Color) = lower('red') OR lower(Color) IN (lower('BLUE'))
GROUP BY Color

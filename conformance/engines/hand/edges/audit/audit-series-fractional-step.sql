-- GENERATESERIES(0, 0.3, 0.1) in floating point: start + i * step while it does not pass the end
-- (3 * 0.1 is a hair above 0.3).
SELECT v FROM (SELECT CAST(0 AS DOUBLE) + i * CAST(0.1 AS DOUBLE) AS v FROM range(0, 1000) r(i))
WHERE v <= CAST(0.3 AS DOUBLE)
ORDER BY v

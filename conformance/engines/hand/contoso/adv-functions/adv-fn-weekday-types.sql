SELECT CAST(d AS TIMESTAMP), dayofweek(d) + 1, dayofweek(d) + 1, isodow(d), isodow(d) - 1
FROM (SELECT unnest(generate_series(DATE '2024-02-25', DATE '2024-03-02', INTERVAL 1 DAY))::DATE AS d)
ORDER BY d

-- DATEDIFF counts boundaries crossed; weeks start on Sunday.
SELECT date_diff('second', TIMESTAMP '2023-12-31 23:59:59', TIMESTAMP '2024-01-01'),
       date_diff('minute', TIMESTAMP '1899-12-30 10:59:59', TIMESTAMP '1899-12-30 11:00:00'),
       date_diff('hour', TIMESTAMP '1899-12-30 10:59:00', TIMESTAMP '1899-12-30 11:00:00'),
       date_diff('day', TIMESTAMP '2024-01-01 23:00:00', TIMESTAMP '2024-01-02'),
       date_diff('day', DATE '2024-01-06' - CAST(dayofweek(DATE '2024-01-06') AS INTEGER), DATE '2024-01-07' - CAST(dayofweek(DATE '2024-01-07') AS INTEGER)) // 7,
       date_diff('month', DATE '2024-01-31', DATE '2024-02-01'),
       date_diff('quarter', DATE '2024-03-31', DATE '2024-04-01'),
       date_diff('year', DATE '2023-12-31', DATE '2024-01-01'),
       date_diff('month', DATE '2024-03-01', DATE '2023-01-01')

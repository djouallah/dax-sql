-- Dates are day numbers: date +/- a number is a date, date - date a date too (day count from day zero).
SELECT TIMESTAMP '2024-03-01' - INTERVAL 1 DAY, TIMESTAMP '2024-03-01' + INTERVAL 12 HOUR,
       TIMESTAMP '1899-12-30' + INTERVAL (date_diff('day', DATE '2024-02-01', DATE '2024-03-01')) DAY,
       date_diff('day', DATE '2023-03-01', DATE '2024-03-01'),
       CAST(date_diff('day', DATE '1899-12-30', DATE '2024-01-01') AS DOUBLE),
       date_diff('day', DATE '1899-12-30', DATE '2024-01-01') > 45000,
       TIMESTAMP '1899-12-30' - INTERVAL 1 DAY

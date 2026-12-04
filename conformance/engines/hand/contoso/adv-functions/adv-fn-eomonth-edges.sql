-- EOMONTH: fractional months rounded; text is a date; blank stays blank.
SELECT CAST(last_day(DATE '2024-01-31' + INTERVAL 1 MONTH) AS TIMESTAMP),
       CAST(last_day(DATE '2024-01-15' + INTERVAL (CAST(round(1.9) AS INTEGER)) MONTH) AS TIMESTAMP),
       CAST(last_day(DATE '2024-01-15' + INTERVAL (CAST(round(-1.9) AS INTEGER)) MONTH) AS TIMESTAMP),
       CAST(last_day(DATE '2024-03-31' - INTERVAL 13 MONTH) AS TIMESTAMP),
       CAST(last_day(DATE '2023-02-01') AS TIMESTAMP),
       CAST(last_day(CAST('2024-01-15' AS DATE)) AS TIMESTAMP),
       CAST(NULL AS TIMESTAMP)

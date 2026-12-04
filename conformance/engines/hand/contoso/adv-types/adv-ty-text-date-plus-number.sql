-- a text that reads as a date becomes its serial number (days since 1899-12-30)
SELECT (d - DATE '1899-12-30') + 1
FROM (SELECT CAST('2024-01-05' AS DATE) AS d)

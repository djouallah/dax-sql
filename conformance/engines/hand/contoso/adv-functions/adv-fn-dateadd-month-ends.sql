-- DATEADD by months clamps to month end; a set ending at its month's end takes the whole shifted month.
SELECT (SELECT min(Date) FROM "Date" WHERE Date = least(DATE '2024-03-31' - INTERVAL 1 MONTH, last_day(DATE '2024-03-31' - INTERVAL 1 MONTH))),
       (SELECT max(Date) FROM "Date" WHERE Date = DATE '2024-02-29' - INTERVAL 1 YEAR),
       (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM "Date" WHERE Date BETWEEN DATE '2024-01-01' - INTERVAL 3 MONTH AND last_day(DATE '2024-03-31' - INTERVAL 3 MONTH))

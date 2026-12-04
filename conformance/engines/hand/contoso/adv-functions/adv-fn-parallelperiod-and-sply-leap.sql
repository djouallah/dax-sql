-- PARALLELPERIOD(-1, YEAR) of Feb 29 2024: all of 2023; SAMEPERIODLASTYEAR: Feb 28 2023; PARALLELPERIOD(1, QUARTER) of Feb 10: Q2 2024
SELECT
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON s.OrderDate = d."Date" WHERE d.Year = 2024 - 1),
  (SELECT nullif(count(*), 0) FROM "Date" WHERE Year = 2024 - 1),
  (SELECT CAST(max("Date") AS TIMESTAMP) FROM "Date" WHERE CAST("Date" AS DATE) = DATE '2024-02-29' - INTERVAL 1 YEAR),
  (SELECT nullif(count(*), 0) FROM "Date" WHERE Year = 2024 AND Quarter = 1 + 1)

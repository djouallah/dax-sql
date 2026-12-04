-- NEXTDAY/NEXTYEAR/PREVIOUSDAY shift the given dates; the shifted dates exist only if the Date table has them
SELECT
  (SELECT nullif(count(*), 0) FROM "Date" WHERE CAST("Date" AS DATE) = DATE '2024-12-31' + 1),
  (SELECT nullif(count(*), 0) FROM "Date" WHERE year("Date") = 2024 + 1),
  (SELECT nullif(count(*), 0) FROM "Date" WHERE CAST("Date" AS DATE) = DATE '2023-01-01' - 1)

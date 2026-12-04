SELECT
  (SELECT sum(Budget) FROM Budget WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE Weekday = 2)),
  (SELECT sum(Budget) FROM Budget WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" = DATE '2024-03-15')),
  (SELECT sum(Budget) FROM Budget WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" IN (DATE '2024-03-15', DATE '2024-04-01'))),
  (SELECT sum(Budget) FROM Budget)

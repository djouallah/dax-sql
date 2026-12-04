-- Single days: the fiscal year, the first and last dates of its fiscal year (6/30) the Date table
-- holds, and the last date of its calendar year the Date table holds.
WITH days AS (SELECT * FROM "Date" WHERE "Date" IN (DATE '2022-01-01', DATE '2022-06-30', DATE '2022-07-01',
              DATE '2024-02-29', DATE '2024-06-30', DATE '2024-07-01', DATE '2024-12-31'))
SELECT days."Date", days."Fiscal Year",
  (SELECT min(x."Date") FROM "Date" x WHERE x."Fiscal Year" = days."Fiscal Year"),
  (SELECT max(x."Date") FROM "Date" x WHERE x."Fiscal Year" = days."Fiscal Year"),
  (SELECT max(x."Date") FROM "Date" x WHERE x.Year = days.Year)
FROM days ORDER BY days."Date"

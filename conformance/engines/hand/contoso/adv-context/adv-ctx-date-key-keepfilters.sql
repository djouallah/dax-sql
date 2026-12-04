-- Per Date[Year] (with the date table's blank row): KEEPFILTERS keeps the year of the row; a plain
-- filter on the marked date table's key removes every filter on Date (the year too).
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION SELECT NULL),
s AS (SELECT d."Year", s.OrderDate, s.Amount FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
m AS (
  SELECT y."Year",
    (SELECT SUM(Amount) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year" AND s.OrderDate >= DATE '2023-06-01') AS kept,
    (SELECT SUM(Amount) FROM s WHERE s.OrderDate >= DATE '2023-06-01' AND s."Year" IS NOT NULL) AS plain
  FROM y)
SELECT * FROM m WHERE kept IS NOT NULL OR plain IS NOT NULL ORDER BY "Year" NULLS FIRST

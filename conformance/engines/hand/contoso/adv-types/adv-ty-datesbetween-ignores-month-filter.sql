-- DATESBETWEEN ignores the month filter (its range is the column's whole range); as a CALCULATE filter
-- on the marked date table's key it replaces the month filter.
SELECT (SELECT nullif(count(*), 0) FROM "Date" WHERE "Date" BETWEEN DATE '2024-01-01' AND DATE '2024-12-31'),
  (SELECT sum(Amount) FROM Sales WHERE OrderDate BETWEEN DATE '2024-01-01' AND DATE '2024-12-31')

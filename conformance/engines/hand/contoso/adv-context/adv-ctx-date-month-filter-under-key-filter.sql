-- Days of February 2024; a Year filter intersects with the days; ALL(Year) keeps the days; ALL(Date) clears them.
WITH s AS (SELECT d."Date", d."Year", s.Amount FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
f AS (SELECT * FROM s WHERE "Date" BETWEEN DATE '2024-02-01' AND DATE '2024-02-29')
SELECT (SELECT SUM(Amount) FROM f),
  (SELECT SUM(Amount) FROM f WHERE "Year" = 2023),
  (SELECT SUM(Amount) FROM f),
  (SELECT SUM(Amount) FROM s)

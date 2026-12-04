SELECT g."Day Name",
  (SELECT SUM(b.Budget) FROM Budget b WHERE b.YearMonth IN (SELECT YearMonth FROM "Date" d WHERE d."Day Name" = g."Day Name")) AS x,
  (SELECT NULLIF(COUNT(DISTINCT s."Order Number"), 0) FROM Sales s JOIN "Date" d ON s."Order Date" = d."Date" WHERE d."Day Name" = g."Day Name") AS y
FROM (SELECT DISTINCT "Day Name" FROM "Date") g

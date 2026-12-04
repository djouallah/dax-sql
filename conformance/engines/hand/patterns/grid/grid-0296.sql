SELECT g."Month",
  (SELECT SUM(b.Budget) FROM Budget b WHERE b.YearMonth IN (SELECT YearMonth FROM "Date" d WHERE d."Month" = g."Month")) AS x,
  (SELECT SUM(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON s."Delivery Date" = d."Date" WHERE d."Month" = g."Month") AS y
FROM (SELECT DISTINCT "Month" FROM "Date") g

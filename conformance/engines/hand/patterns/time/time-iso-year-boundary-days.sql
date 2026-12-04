-- The days whose ISO year is not their calendar year, with their sales.
SELECT d."Date", d."Year", d."ISO Year", d."ISO Week", 1,
  (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" = d."Date")
FROM "Date" d WHERE d."ISO Year" <> d."Year"
ORDER BY d."Date"

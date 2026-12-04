-- Per year (blank row included): no customer selected -> the largest return of the year; SUM without
-- CALCULATE is all sales (not blank), and DATESBETWEEN backwards is empty -> blank customers.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL)
SELECT y."Year",
  (SELECT max(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d."Year" = y."Year") AS m0,
  CASE WHEN (SELECT sum(Amount) FROM Sales) IS NULL THEN 0 ELSE
    (SELECT NULLIF(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
       WHERE d."Date" BETWEEN DATE '2024-12-25' AND DATE '2024-11-09') END AS m1
FROM y

-- Per year (blank row included): DATESBETWEEN from a later to an earlier date is empty (blank); the orders over 100.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL)
SELECT y."Year",
  (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN DATE '2024-07-10' AND DATE '2023-05-02'),
  (SELECT NULLIF(count(*), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = y."Year" AND s.Amount > 100)
FROM years y

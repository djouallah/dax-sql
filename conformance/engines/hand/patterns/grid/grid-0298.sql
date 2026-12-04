SELECT g."Fiscal Year",
  (SELECT NULLIF(COUNT(*), 0) FROM Inventory i JOIN "Date" d ON i."Date" = d."Date" WHERE d."Fiscal Year" = g."Fiscal Year") AS x,
  (SELECT SUM(s.Quantity) FROM Sales s JOIN "Date" d ON s."Order Date" = d."Date" WHERE d."Fiscal Year" = g."Fiscal Year") AS y
FROM (SELECT DISTINCT "Fiscal Year" FROM "Date") g

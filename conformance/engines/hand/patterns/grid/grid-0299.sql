SELECT g.Weekday,
  (SELECT NULLIF(COUNT(*), 0) FROM Inventory i JOIN "Date" d ON i."Date" = d."Date" WHERE d.Weekday = g.Weekday) AS x,
  (SELECT SUM(s.Quantity * s."Net Price") / NULLIF(COUNT(DISTINCT s."Order Number"), 0) FROM Sales s JOIN "Date" d ON s."Delivery Date" = d."Date" WHERE d.Weekday = g.Weekday) AS y
FROM (SELECT DISTINCT Weekday FROM "Date") g

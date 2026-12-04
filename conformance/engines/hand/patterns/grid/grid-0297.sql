SELECT g.Weekday,
  (SELECT SUM(b.Budget) FROM Budget b WHERE b.YearMonth IN (SELECT YearMonth FROM "Date" d WHERE d.Weekday = g.Weekday)) AS x,
  (SELECT NULLIF(COUNT(*), 0) FROM Inventory i JOIN "Date" d ON i."Date" = d."Date" WHERE d.Weekday = g.Weekday) AS y
FROM (SELECT DISTINCT Weekday FROM "Date") g

-- every Weekday of Date; distinct customers (a blank one counts) of sales shipped on its dates, Target Amount on its dates
SELECT w.Weekday,
  (SELECT NULLIF(COUNT(DISTINCT COALESCE(CAST(s.CustomerKey AS VARCHAR), '<blank>')), 0) FROM Sales AS s JOIN "Date" AS d ON s."Ship Date" = d."Date" WHERE d.Weekday = w.Weekday) AS x,
  (SELECT SUM(t.Target) FROM Target AS t JOIN "Date" AS d ON t."Date" = d."Date" WHERE d.Weekday = w.Weekday) AS y
FROM (SELECT DISTINCT Weekday FROM "Date") AS w

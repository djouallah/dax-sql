-- every Weekday of Date; distinct non-blank customers of sales ordered on its dates, Target Amount on its dates
SELECT w.Weekday,
  (SELECT NULLIF(COUNT(DISTINCT s.CustomerKey), 0) FROM Sales AS s JOIN "Date" AS d ON s."Order Date" = d."Date" WHERE d.Weekday = w.Weekday) AS x,
  (SELECT SUM(t.Target) FROM Target AS t JOIN "Date" AS d ON t."Date" = d."Date" WHERE d.Weekday = w.Weekday) AS y
FROM (SELECT DISTINCT Weekday FROM "Date") AS w

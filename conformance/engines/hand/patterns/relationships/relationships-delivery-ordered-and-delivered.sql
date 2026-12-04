-- 2024 months: sales ordered in the month, and those both ordered and delivered in it.
WITH s AS (SELECT o.YearMonth AS om, o.Year AS oy, d.YearMonth AS dm, Quantity * "Net Price" AS a
           FROM Sales LEFT JOIN "Date" o ON o.Date = "Order Date" LEFT JOIN "Date" d ON d.Date = "Delivery Date"),
m AS (SELECT DISTINCT YearMonth FROM "Date" WHERE Year = 2024),
r AS (SELECT YearMonth,
        (SELECT sum(a) FROM s WHERE om = m.YearMonth AND oy = 2024) AS o,
        (SELECT sum(a) FROM s WHERE om = m.YearMonth AND oy = 2024 AND dm = m.YearMonth) AS od
      FROM m)
SELECT * FROM r WHERE COALESCE(o, od) IS NOT NULL
ORDER BY YearMonth

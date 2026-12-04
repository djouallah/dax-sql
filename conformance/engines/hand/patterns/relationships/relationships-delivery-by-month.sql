-- 2024 months: sales by order month, and by delivery month through the inactive relationship.
WITH s AS (SELECT o.YearMonth AS om, o.Year AS oy, d.YearMonth AS dm, d.Year AS dy, Quantity * "Net Price" AS a
           FROM Sales LEFT JOIN "Date" o ON o.Date = "Order Date" LEFT JOIN "Date" d ON d.Date = "Delivery Date"),
m AS (SELECT DISTINCT YearMonth FROM "Date" WHERE Year = 2024),
r AS (SELECT YearMonth,
        (SELECT sum(a) FROM s WHERE om = m.YearMonth AND oy = 2024) AS o,
        (SELECT sum(a) FROM s WHERE dm = m.YearMonth AND dy = 2024) AS d,
        (SELECT NULLIF(count(*), 0) FROM s WHERE dm = m.YearMonth AND dy = 2024) AS n
      FROM m)
SELECT * FROM r WHERE COALESCE(o, d, n) IS NOT NULL
ORDER BY YearMonth

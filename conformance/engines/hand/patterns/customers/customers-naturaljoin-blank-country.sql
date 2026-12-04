-- 2024: buyers by country joined with orders by country and gender.
WITH x AS (SELECT c.Country, c.Gender, s.CustomerKey, s."Order Number" AS o
           FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Year = 2024),
b AS (SELECT Country, count(DISTINCT CustomerKey) AS n FROM x GROUP BY ALL),
o AS (SELECT Country, Gender, count(DISTINCT o) AS n FROM x GROUP BY ALL)
SELECT b.Country, b.n, o.Gender, o.n FROM b JOIN o ON o.Country = b.Country ORDER BY b.Country, o.Gender

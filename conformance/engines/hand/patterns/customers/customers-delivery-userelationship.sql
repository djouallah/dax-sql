-- Distinct buyers by order year and by delivery year.
WITH o AS (SELECT d.Year, count(DISTINCT s.CustomerKey) AS n FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL),
dl AS (SELECT d.Year, count(DISTINCT s.CustomerKey) AS n FROM Sales s JOIN "Date" d ON d.Date = s."Delivery Date" GROUP BY ALL)
SELECT coalesce(o.Year, dl.Year) AS y, o.n, dl.n FROM o FULL JOIN dl ON o.Year = dl.Year ORDER BY y

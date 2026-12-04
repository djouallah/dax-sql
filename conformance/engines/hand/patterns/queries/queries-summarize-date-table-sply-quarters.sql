-- The Date table from 2023 by year and quarter: its days, the quarter's sales, and the same
-- quarter a year before, by order date and by delivery date.
WITH q AS (SELECT Year, Quarter, count(*) AS days FROM "Date" WHERE Year >= 2023 GROUP BY ALL),
o AS (SELECT d.Year, d.Quarter, sum(s.Quantity * s."Net Price") AS amt FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL),
dl AS (SELECT d.Year, d.Quarter, sum(s.Quantity * s."Net Price") AS amt FROM Sales s JOIN "Date" d ON d.Date = s."Delivery Date" GROUP BY ALL)
SELECT q.Year, q.Quarter, q.days, o.amt, py.amt, pyd.amt
FROM q LEFT JOIN o ON o.Year = q.Year AND o.Quarter = q.Quarter
LEFT JOIN o py ON py.Year = q.Year - 1 AND py.Quarter = q.Quarter
LEFT JOIN dl pyd ON pyd.Year = q.Year - 1 AND pyd.Quarter = q.Quarter
ORDER BY q.Year, q.Quarter

-- By month of 2024: x2 around YOY = (sales - sales of the same month a year back) * 2.
WITH sm AS (SELECT d.Year, d.Month, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY ALL),
m AS (SELECT DISTINCT Month FROM "Date" WHERE Year = 2024),
r AS (SELECT m.Month, c.v AS c, p.v AS p FROM m LEFT JOIN sm c ON c.Year = 2024 AND c.Month = m.Month LEFT JOIN sm p ON p.Year = 2023 AND p.Month = m.Month)
SELECT Month, (coalesce(c, 0) - coalesce(p, 0)) * 2 FROM r WHERE c IS NOT NULL OR p IS NOT NULL ORDER BY Month

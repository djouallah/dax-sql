-- x2 around Tenfold: Tenfold is [Sales Amount] * 10 whatever the measure; doubled.
WITH a AS (SELECT sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024)
SELECT v * 10 * 2, v * 10 * 2, v * 10 * 2 FROM a

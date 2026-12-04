-- Year 2024: its sales, and the selected years' (2024) sales.
WITH x AS (SELECT d.Year, s.Amount FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate)
SELECT d.Year, (SELECT sum(Amount) FROM x WHERE x.Year = d.Year), (SELECT sum(Amount) FROM x WHERE x.Year = 2024)
FROM (SELECT DISTINCT Year FROM "Date" WHERE Year = 2024) d

-- Items Current and PY, each crossed with the Scale items (x2, plus1): Scale wraps Time Calc.
WITH q AS (SELECT d.Year, sum(s.Qty) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
t(v) AS (SELECT (SELECT v FROM q WHERE Year = 2024) UNION ALL SELECT (SELECT v FROM q WHERE Year = 2023))
SELECT sum(v * 2) + sum(coalesce(v, 0) + 1) FROM t

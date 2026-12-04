-- By year: AVERAGEX over customers of a SUMX over Sales with no CALCULATE around it: no context
-- transition from the customer, so each customer sees the year's sum of Amount * Qty (each row's
-- measure is its own Amount); the largest row amount.
WITH f AS (SELECT s.*, d.Year FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate),
y AS (SELECT Year, sum(Amount * Qty) AS v, max(Amount) AS m FROM f GROUP BY Year),
cust AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL)
SELECT y.Year, avg(y.v), max(y.m) FROM y, cust GROUP BY y.Year ORDER BY y.Year

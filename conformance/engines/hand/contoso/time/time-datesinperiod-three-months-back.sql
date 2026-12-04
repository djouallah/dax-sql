-- Sales in the three months up to 2024-03-31.
WITH p AS (SELECT DATE '2024-03-31' AS e),
b AS (SELECT CASE WHEN e = last_day(e) THEN last_day(CAST(e - INTERVAL 3 MONTH AS DATE)) ELSE CAST(e - INTERVAL 3 MONTH AS DATE) END AS s, e FROM p)
SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate, b
WHERE CAST(d."Date" AS DATE) > b.s AND CAST(d."Date" AS DATE) <= b.e

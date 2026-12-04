-- BLANK * 2 = BLANK, BLANK + 1 = 1
SELECT "Line Number", q * 2, COALESCE(q, 0) + 1, COALESCE(q, 0)
FROM (SELECT "Line Number", SUM(Quantity) AS q FROM Sales GROUP BY "Line Number")

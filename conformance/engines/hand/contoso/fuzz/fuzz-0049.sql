-- One row: all sales (ALL(Sales) also lifts the empty date range), the sales, and per city (the
-- blank row's too) the largest amount, averaged.
SELECT (SELECT sum(Amount) FROM Sales),
       (SELECT abs(sum(Amount)) FROM Sales),
       (SELECT avg(m) FROM (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL) c, (SELECT max(Amount) AS m FROM Sales))

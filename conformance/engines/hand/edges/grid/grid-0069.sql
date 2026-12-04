-- per Quantity, then the total row (blank Quantity) last
SELECT Quantity, SUM(Quantity) AS v FROM Sales GROUP BY ROLLUP (Quantity)
ORDER BY GROUPING(Quantity), Quantity

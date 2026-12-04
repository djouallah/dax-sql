SELECT OrderDate, count(*) AS v FROM Sales GROUP BY ROLLUP (OrderDate) ORDER BY OrderDate IS NULL, OrderDate

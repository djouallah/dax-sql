SELECT OrderDate, sum(Amount) FROM Sales GROUP BY ROLLUP (OrderDate) ORDER BY GROUPING(OrderDate), OrderDate NULLS FIRST

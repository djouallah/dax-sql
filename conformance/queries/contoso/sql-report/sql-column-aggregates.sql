-- note: aggregates of columns beside a measure
SELECT Category.Category, SUM(Sales.Amount) AS amount, COUNT(DISTINCT Sales.CustomerKey) AS buyers, MAX(Sales.Qty) AS most, AGG("Sales Amount") AS sales FROM model GROUP BY ALL

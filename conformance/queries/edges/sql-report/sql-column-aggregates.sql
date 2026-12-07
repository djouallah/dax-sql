-- note: aggregates of columns by region
SELECT Region.Region, SUM(Sales.Quantity) AS qty, COUNT(DISTINCT Sales.CustomerKey) AS buyers, AVG(Sales.Discount) AS discount, AGG(Customers) AS customers FROM model GROUP BY ALL

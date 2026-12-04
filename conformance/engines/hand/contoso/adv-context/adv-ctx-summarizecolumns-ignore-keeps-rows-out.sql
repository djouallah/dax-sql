-- Customers with sales; their target: the targets of their city (CityTarget filtered by Customer[City]).
WITH g AS (SELECT cu.Customer,
        (SELECT sum(Amount) FROM Sales s WHERE s.CustomerKey IN (SELECT CustomerKey FROM Customer c WHERE c.Customer = cu.Customer)) AS sales,
        (SELECT sum(Target) FROM CityTarget t WHERE t.City IN (SELECT City FROM Customer c WHERE c.Customer = cu.Customer)) AS target
      FROM (SELECT DISTINCT Customer FROM Customer) cu)
SELECT * FROM g WHERE sales IS NOT NULL ORDER BY Customer

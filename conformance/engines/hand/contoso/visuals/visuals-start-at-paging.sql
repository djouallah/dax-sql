-- (Customer, City) with sales, from ('Bob', 'London') on.
WITH k AS (SELECT cu.Customer, cu.City, sum(s.Amount) AS sa
           FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey GROUP BY cu.Customer, cu.City)
SELECT * FROM k
WHERE lower(Customer) > lower('Bob') OR (lower(Customer) = lower('Bob') AND lower(City) >= lower('London'))
ORDER BY Customer, City

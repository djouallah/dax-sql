-- Per customer: its city's targets; blank (and dropped) when none.
SELECT c.Customer, sum(t.Target)
FROM Customer c JOIN CityTarget t ON t.City = c.City
GROUP BY c.Customer

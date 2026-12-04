-- Under role Paris (Customer[City] = "Paris"): COUNTROWS(Customer) of the role's customers.
SELECT nullif(count(*), 0) FROM Customer WHERE City = 'Paris'

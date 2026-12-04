SELECT Name, avg(Price) FROM Product WHERE NOT (coalesce(ProductKey, 0) = 5) GROUP BY Name

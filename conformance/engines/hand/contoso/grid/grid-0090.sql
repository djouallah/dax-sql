SELECT Name, avg(Price) FROM Product WHERE Name = 'Mountain Bike' OR CategoryKey <> 1 GROUP BY Name

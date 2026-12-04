SELECT Name, avg(Price) FROM Product WHERE CategoryKey BETWEEN 1 AND 3 AND Price IN (50, 1000) GROUP BY Name

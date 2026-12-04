SELECT Name, avg(Price) FROM Product GROUP BY ROLLUP (Name) ORDER BY Name IS NULL, Name

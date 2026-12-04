SELECT Name, avg(Price) FROM Product WHERE Name IS DISTINCT FROM 'Helmet' AND Name IS DISTINCT FROM 'Jersey' GROUP BY Name

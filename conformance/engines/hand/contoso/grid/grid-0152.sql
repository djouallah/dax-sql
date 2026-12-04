SELECT Name, CAST(avg(Price) AS DOUBLE) / count(*) FROM Product GROUP BY Name

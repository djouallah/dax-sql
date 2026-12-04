SELECT Name, CAST(avg(Price) AS DOUBLE) / NULLIF(avg(Price), 0) FROM Product GROUP BY Name

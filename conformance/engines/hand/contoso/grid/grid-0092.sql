SELECT Name, count(*) FROM Product GROUP BY Name HAVING avg(Price) > 0

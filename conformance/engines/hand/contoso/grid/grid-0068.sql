SELECT Name, avg(Price) AS v FROM Product GROUP BY Name ORDER BY v DESC, Name

SELECT Name, avg(Price) FROM Product WHERE (ProductKey >= 1 AND ProductKey <= 5) OR Price >= 50 GROUP BY Name

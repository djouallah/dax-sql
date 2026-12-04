-- Sales Amount by product, by it descending then name, START AT (1600, 'Mountain Bike'): with a
-- whole-number literal on the fixed-decimal measure, Power BI starts after the group equal to it.
WITH k AS (SELECT p.Name, sum(s.Amount) AS sa FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name)
SELECT Name, sa FROM k
WHERE sa < 1600
ORDER BY sa DESC, Name

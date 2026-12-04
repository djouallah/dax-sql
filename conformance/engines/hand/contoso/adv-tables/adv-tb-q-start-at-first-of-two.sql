-- City, color pairs with sales, ordered by city then color, from the first Paris row on.
WITH r AS (SELECT c.City, p.Color, sum(s.Amount) AS s FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey) GROUP BY ALL)
SELECT * FROM r WHERE lower(City) >= lower('Paris')
ORDER BY City, Color

-- City, color pairs with sales, ordered by city then color desc, from ("Paris", "Blue") on.
WITH r AS (SELECT c.City, p.Color, sum(s.Amount) AS s FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey) GROUP BY ALL)
SELECT * FROM r WHERE lower(City) > lower('Paris') OR (lower(City) = lower('Paris') AND lower(Color) <= lower('Blue'))
ORDER BY City, Color DESC

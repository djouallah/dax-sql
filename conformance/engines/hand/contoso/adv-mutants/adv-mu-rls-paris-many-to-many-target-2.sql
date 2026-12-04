-- Role RedOnly: Sales holds red products' rows; CityTarget is not reached, nor does it filter Sales.
SELECT t.City, sum(t.Target),
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red')
FROM CityTarget t GROUP BY t.City ORDER BY t.City

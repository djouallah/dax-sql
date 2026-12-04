-- Inner color replaces the outer color; KEEPFILTERS intersects Red with Blue; filters on Name stay.
WITH s AS (SELECT p.Color, p.Name, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT
  (SELECT SUM(Amount) FROM s WHERE Color = 'Red'),
  (SELECT SUM(Amount) FROM s WHERE Color = 'Red' AND Color = 'Blue'),
  (SELECT SUM(Amount) FROM s WHERE Color = 'Red' AND Name = 'Jersey'),
  (SELECT SUM(Amount) FROM s WHERE Color = 'Red' AND Name = 'Cap')

-- Color x city of the sales rows: the sales of the pair, of the city (all colors), of the color (all customers).
WITH f AS (SELECT p.Color, c.City, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey),
k AS (SELECT DISTINCT Color, City FROM f)
SELECT k.Color, k.City,
  (SELECT sum(Amount) FROM f WHERE f.Color = k.Color AND f.City = k.City),
  (SELECT sum(Amount) FROM f WHERE f.City = k.City),
  (SELECT sum(Amount) FROM f WHERE f.Color = k.Color)
FROM k ORDER BY k.Color, k.City

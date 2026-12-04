WITH f AS (SELECT s.Amount, p.Color, c.City FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
      LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey)
SELECT (SELECT sum(Amount) FROM f WHERE (Color, City) IN (('Red', 'Paris'), ('Black', 'London'))),
       (SELECT sum(Amount) FROM f WHERE Color IN ('Red', 'Black') AND City IN ('Paris', 'London'))

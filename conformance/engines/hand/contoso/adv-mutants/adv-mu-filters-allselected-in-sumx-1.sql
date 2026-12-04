-- Color in (Red, Blue), City = Paris: for each Paris customer, the selected total (all Paris red/blue).
WITH f AS (SELECT s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
           WHERE p.Color IN ('Red', 'Blue') AND c.City = 'Paris'),
n AS (SELECT count(DISTINCT Customer) AS k FROM Customer WHERE City = 'Paris')
SELECT (SELECT sum(Amount) FROM f) * k, (SELECT sum(Amount) FROM f) * k FROM n

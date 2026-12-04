-- By country: customer rows times the country's quantity (no transition), and the per-customer
-- sum (transition), i.e. the country's quantity.
WITH q AS (SELECT c.Country, SUM(s.Quantity) AS qty FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY ALL),
n AS (SELECT Country, count(*) AS n FROM Customer GROUP BY ALL)
SELECT q.Country, n.n * q.qty, q.qty FROM q JOIN n ON n.Country = q.Country

-- Role Paris: City x Color (Product's blank row too); ALL(Customer) still sees Paris only.
WITH ps AS (SELECT s.*, c.City, p.Color FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
            JOIN Product p ON p.ProductKey = s.ProductKey),
cities AS (SELECT DISTINCT City FROM Customer WHERE City = 'Paris'),
colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
g AS (SELECT ci.City, co.Color,
  (SELECT sum(Amount) FROM ps WHERE ps.City = ci.City AND ps.Color IS NOT DISTINCT FROM co.Color) AS s,
  (SELECT sum(Amount) FROM ps WHERE ps.Color IS NOT DISTINCT FROM co.Color) AS a FROM cities ci, colors co)
SELECT * FROM g WHERE s IS NOT NULL OR a IS NOT NULL ORDER BY City, Color NULLS FIRST

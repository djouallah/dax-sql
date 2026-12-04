-- City x color (each with its blank row); Sales per pair, City Only per city.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
     colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     pair AS (SELECT c.City, p.Color, sum(s.Amount) AS v FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey) GROUP BY ALL),
     city AS (SELECT c.City, sum(s.Amount) AS v FROM Sales s JOIN Customer c USING (CustomerKey) GROUP BY ALL)
SELECT ci.City, co.Color, pr.v, cy.v
FROM cities ci CROSS JOIN colors co
LEFT JOIN pair pr ON pr.City IS NOT DISTINCT FROM ci.City AND pr.Color IS NOT DISTINCT FROM co.Color
LEFT JOIN city cy ON cy.City IS NOT DISTINCT FROM ci.City
WHERE pr.v IS NOT NULL OR cy.v IS NOT NULL
ORDER BY ci.City NULLS FIRST, co.Color NULLS FIRST

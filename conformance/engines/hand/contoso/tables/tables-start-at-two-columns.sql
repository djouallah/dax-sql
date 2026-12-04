-- Sales per color and city (blanks for unmatched keys), ordered by both, from (Black, Paris) on.
WITH t AS (SELECT p.Color, c.City, sum(s.Amount) AS s FROM Sales s
           LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
           GROUP BY p.Color, c.City)
SELECT Color, City, s FROM t
WHERE (coalesce(Color, ''), coalesce(City, '')) >= ('Black', 'Paris')
ORDER BY Color NULLS FIRST, City NULLS FIRST

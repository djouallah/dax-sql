-- SUMMARIZE(Sales, Product[Color]): each group's Sales rows stay a filter, so ALL(Product[Color])
-- still sees only the group's rows.
WITH f AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT Color, sum(Amount) AS s,
       (SELECT sum(g.Amount) FROM f g WHERE g.Color IS NOT DISTINCT FROM f.Color) AS "all"
FROM f GROUP BY Color

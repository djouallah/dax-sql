-- ADDCOLUMNS and SUMMARIZECOLUMNS remove the color filter (the total); SUMMARIZE's own extension
-- keeps its group's Sales rows (the color's sales).
WITH t AS (SELECT sum(Amount) AS v FROM Sales)
SELECT p.Color, t.v, t.v, sum(s.Amount)
FROM Sales s JOIN Product p USING (ProductKey), t
GROUP BY p.Color, t.v
ORDER BY p.Color NULLS FIRST

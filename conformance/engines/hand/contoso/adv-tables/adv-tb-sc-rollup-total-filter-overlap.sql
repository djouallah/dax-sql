-- Color rows under the filter argument (Red, Blue); the total row under both it and the grand-total filter (Red).
WITH s AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color IN ('Red', 'Blue'))
SELECT * FROM (
  SELECT Color, false AS t, sum(Amount) AS s FROM s GROUP BY Color
  UNION ALL
  SELECT NULL, true, sum(Amount) FROM s WHERE Color IN ('Red') HAVING count(*) > 0)
ORDER BY t, Color

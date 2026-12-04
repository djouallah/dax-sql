-- Color rows unfiltered; the total row only takes the grand-total filter (Red).
WITH s AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey))
SELECT * FROM (
  SELECT Color, false AS t, sum(Amount) AS s FROM s GROUP BY Color
  UNION ALL
  SELECT NULL, true, sum(Amount) FROM s WHERE Color = 'Red' HAVING count(*) > 0)
ORDER BY t, Color

-- RANKX of the colors (with the blank: Lock's and Product's blank row) by quantity, a blank as 0
WITH c AS (SELECT DISTINCT Color FROM (SELECT Color FROM Product UNION ALL SELECT NULL)),
q AS (SELECT c.Color, (SELECT SUM(s.Quantity) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color IS NOT DISTINCT FROM c.Color) AS qty FROM c)
SELECT Color, qty,
  rank() OVER (ORDER BY coalesce(qty, 0) DESC),
  dense_rank() OVER (ORDER BY coalesce(qty, 0) DESC),
  rank() OVER (ORDER BY coalesce(qty, 0) ASC)
FROM q ORDER BY Color IS NOT NULL, lower(Color)

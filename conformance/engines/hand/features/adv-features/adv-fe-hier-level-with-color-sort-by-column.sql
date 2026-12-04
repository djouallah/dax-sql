-- Color is outside the hierarchy and Category only filtered: no level in scope, Total and 1
WITH dim AS (SELECT DISTINCT Color, "Color Order" FROM Product WHERE Category = 'Bikes'),
a AS (SELECT p.Color, p."Color Order", SUM(s.Amount) AS amt FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey WHERE p.Category = 'Bikes' GROUP BY ALL),
r AS (
  SELECT d.Color, d."Color Order" AS co, false AS t, a.amt FROM dim AS d LEFT JOIN a USING (Color, "Color Order")
  UNION ALL SELECT NULL, NULL, true, SUM(amt) FROM a
)
SELECT Color, co, t, amt, 'Total' AS lvl, 1 AS share FROM r ORDER BY t DESC, co, lower(Color)

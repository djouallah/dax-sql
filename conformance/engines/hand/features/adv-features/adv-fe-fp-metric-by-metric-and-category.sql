-- the Metric measure needs one Metric picked: its subtotal row (TM) is blank and goes
WITH metric AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS t(metric, ord)),
cats AS (
  SELECT p.Category, false AS tc, SUM(s.Amount) AS amt, SUM(s.Quantity) AS qty, SUM(s.Cost) AS cost
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey GROUP BY p.Category
  UNION ALL
  SELECT NULL, true, SUM(Amount), SUM(Quantity), SUM(Cost) FROM Sales
)
SELECT m.metric, m.ord, c.Category, false AS tm, c.tc,
  CASE m.ord WHEN 0 THEN c.amt WHEN 1 THEN c.qty ELSE c.amt - c.cost END AS v
FROM metric AS m CROSS JOIN cats AS c
ORDER BY m.ord, c.tc DESC, c.Category IS NOT NULL, lower(c.Category)

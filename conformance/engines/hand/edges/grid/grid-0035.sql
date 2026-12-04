SELECT Quantity, v FROM (
  SELECT Quantity, COUNT(*) AS v, 0 AS lvl FROM Sales GROUP BY Quantity
  UNION ALL SELECT NULL, COUNT(*), 1 FROM Sales
) ORDER BY Quantity IS NULL, Quantity, lvl

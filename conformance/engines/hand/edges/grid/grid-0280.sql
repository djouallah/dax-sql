-- every Square Meters value of Store; Total Quantity and Target Amount of its stores
SELECT m."Square Meters",
  (SELECT SUM(s.Quantity) FROM Sales AS s JOIN Store AS b ON s.StoreKey = b.StoreKey WHERE b."Square Meters" = m."Square Meters") AS x,
  (SELECT SUM(t.Target) FROM Target AS t JOIN Store AS b ON t.StoreKey = b.StoreKey WHERE b."Square Meters" = m."Square Meters") AS y
FROM (SELECT DISTINCT "Square Meters" FROM Store) AS m

-- GROUPCROSSAPPLY by name: the names of the Name filter (the Color filter, another filter table,
-- does not remove them); each counted under both filters
WITH n AS (SELECT DISTINCT Name FROM Product WHERE Name IN ('Cap', 'Road Bike'))
SELECT n.Name,
  (SELECT count(*) FROM Product p WHERE p.Name = n.Name AND p.Color IN ('Red')),
  (SELECT count(DISTINCT Color) FROM Product p WHERE p.Color IN ('Red'))
FROM n ORDER BY 1

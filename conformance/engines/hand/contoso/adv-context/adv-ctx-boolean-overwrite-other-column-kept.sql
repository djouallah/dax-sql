-- Each name (with Product's blank row): the name filter stays under Color = "Red".
WITH names AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
     sn AS (SELECT p.Name, p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey))
SELECT n.Name,
  (SELECT sum(Amount) FROM sn WHERE sn.Name IS NOT DISTINCT FROM n.Name AND sn.Color = 'Red'),
  (SELECT sum(Amount) FROM sn WHERE sn.Name IS NOT DISTINCT FROM n.Name AND sn.Color = 'Red'),
  (SELECT sum(Amount) FROM sn WHERE sn.Name IS NOT DISTINCT FROM n.Name)
FROM names n
ORDER BY n.Name NULLS FIRST

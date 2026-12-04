-- Names of red or blue products; per name its sales, the same without the color filter, one color.
WITH n AS (SELECT DISTINCT Name FROM Product WHERE Color IN ('Red', 'Blue')),
     sn AS (SELECT p.Name, p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey))
SELECT n.Name,
  (SELECT sum(Amount) FROM sn WHERE sn.Name = n.Name AND sn.Color IN ('Red', 'Blue')) AS a,
  (SELECT sum(Amount) FROM sn WHERE sn.Name = n.Name) AS b,
  (SELECT count(DISTINCT Color) FROM Product p WHERE p.Name = n.Name AND p.Color IN ('Red', 'Blue')) AS c
FROM n
WHERE a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL
ORDER BY n.Name

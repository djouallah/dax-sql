-- By product name (with Product's blank row): Share of Category (no category filter: share of all
-- sales); plus1 adds one to the share, x2 doubles it.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
sn AS (SELECT p.Name, sum(s.Amount) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name),
r AS (SELECT n.Name, sn.v / nullif((SELECT sum(Amount) FROM Sales), 0) AS share
      FROM names n LEFT JOIN sn ON sn.Name = n.Name)
SELECT Name, share, coalesce(share, 0) + 1, share * 2 FROM r ORDER BY Name NULLS FIRST

-- NATURALLEFTOUTERJOIN of each category's largest product name with every product's name (as
-- text): a left join on Name, one column.
WITH l AS (
  SELECT (SELECT max(p.Name) FROM Product p WHERE p.CategoryKey = c.CategoryKey) AS Name FROM Category c
),
r AS (SELECT Name || '' AS Name FROM Product)
SELECT l.Name FROM l LEFT JOIN r ON r.Name = l.Name

-- INDEX(1, ALL(Category[Category]) ascending): the first category, the blank row's blank first.
-- Under it, the cities (Customer's blank row included) where 2 * DISTINCTCOUNT(Category) + MIN(Sales[Amount]) > 100.
WITH cats AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
pick AS (SELECT Category FROM cats ORDER BY Category ASC NULLS FIRST LIMIT 1),
cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
r AS (
  SELECT c.City,
    coalesce((SELECT count(*) FROM pick), 0) * 2
      + coalesce((SELECT min(s.Amount) FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
          JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category k ON k.CategoryKey = p.CategoryKey
          WHERE cu.City IS NOT DISTINCT FROM c.City AND k.Category IS NOT DISTINCT FROM (SELECT Category FROM pick)), 0) AS v
  FROM cities c)
SELECT NULLIF(count(*) FILTER (WHERE v > 100), 0) FROM r

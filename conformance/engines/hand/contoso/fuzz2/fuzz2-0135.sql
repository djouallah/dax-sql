-- Red sales divided by the count of colors (blank row included) whose quantity is over 100: blank when none.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     n AS (SELECT NULLIF(count(*), 0) AS n FROM colors c
           WHERE coalesce((SELECT sum(s.Qty) FROM Sales s JOIN Product p USING (ProductKey)
                            WHERE p.Color IS NOT DISTINCT FROM c.Color), 0) > 100)
SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color = 'Red')
       / NULLIF(abs((SELECT n FROM n)), 0)

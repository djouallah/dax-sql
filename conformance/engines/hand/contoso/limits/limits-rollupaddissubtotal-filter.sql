-- every color with sales (Is Total false); the grand total row (blank color, Is Total true) under
-- the filter Red, Blue
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     v AS (SELECT c.Color, (SELECT sum(s.Amount) FROM Sales s LEFT JOIN Product p USING (ProductKey)
                            WHERE p.Color IS NOT DISTINCT FROM c.Color) AS s FROM colors c)
SELECT Color, false AS t, s FROM v WHERE s IS NOT NULL
UNION ALL
SELECT NULL, true, s FROM (SELECT sum(s) AS s FROM v WHERE Color IN ('Red', 'Blue')) WHERE s IS NOT NULL
ORDER BY t, Color

WITH v AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
i AS (SELECT Color, row_number() OVER (ORDER BY Color DESC NULLS LAST) - 1 AS idx FROM v),
s AS (SELECT DISTINCT Color, Name FROM Product)
SELECT s.Name, i.idx FROM s JOIN i ON i.Color IS NOT DISTINCT FROM s.Color
ORDER BY i.idx, s.Name

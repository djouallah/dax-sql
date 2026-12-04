-- Product's colors and its blank row's (merged with the stored blank), less the blank
SELECT Color FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL) WHERE Color IS NOT NULL
ORDER BY Color NULLS FIRST

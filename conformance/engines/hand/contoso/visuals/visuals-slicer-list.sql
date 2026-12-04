-- Product's colors and its blank row.
SELECT Color FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL) ORDER BY Color NULLS FIRST

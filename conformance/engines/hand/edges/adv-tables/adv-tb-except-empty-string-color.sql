-- VALUES(Product[Color]) (the blank row's blank included) minus the empty text
SELECT Color FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
WHERE Color IS NULL OR Color <> ''
ORDER BY Color COLLATE en_us NULLS FIRST

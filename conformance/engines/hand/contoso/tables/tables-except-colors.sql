-- VALUES(Product[Color]) (the blank row's too) but Red.
SELECT Color FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL) WHERE Color IS DISTINCT FROM 'Red'

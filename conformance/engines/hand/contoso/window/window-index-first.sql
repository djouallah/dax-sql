-- INDEX(1) over ALL(Name, Price) (the blank row included) by price descending, the name breaking ties.
WITH p AS (SELECT DISTINCT Name, Price FROM Product UNION SELECT NULL, NULL)
SELECT Name, Price FROM p ORDER BY Price DESC NULLS LAST, Name ASC NULLS FIRST LIMIT 1

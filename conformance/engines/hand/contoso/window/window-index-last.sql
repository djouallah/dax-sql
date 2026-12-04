-- INDEX(-1) over ALL(Name, Price) (the blank row included) by price descending: the last row, a blank sorting after every price.
WITH p AS (SELECT DISTINCT Name, Price FROM Product UNION SELECT NULL, NULL)
SELECT Name, Price FROM p ORDER BY Price ASC NULLS FIRST, Name DESC NULLS LAST LIMIT 1

-- Each price (blank row too): MIN(Sales[Amount]) unfiltered (no transition); top 4, price ascending.
WITH pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
r AS (SELECT Price, (SELECT min(Amount) FROM Sales) AS m0 FROM pr)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 DESC NULLS LAST, Price ASC NULLS FIRST) <= 4

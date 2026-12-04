SELECT (SELECT sum(Amount) FROM Sales) AS s, (SELECT count(*) FROM Product) AS n

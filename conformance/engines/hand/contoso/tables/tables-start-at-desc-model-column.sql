-- VALUES(Product[Price]) (the blank row's too, sorting as 0) descending from 800.
SELECT Price FROM (SELECT DISTINCT Price FROM Product UNION SELECT NULL) WHERE coalesce(Price, 0) <= 800 ORDER BY Price DESC NULLS LAST

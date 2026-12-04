-- Each price (Product's blank row too): COUNTROWS(Sales) with no context transition, all rows.
SELECT p.Price, (SELECT count(*) FROM Sales)
FROM (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL) p

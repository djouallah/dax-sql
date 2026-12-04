-- Every product name (the blank row's included): no quarter in scope, so the count of months (Product does not filter Date).
WITH n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL)
SELECT n.Name, (SELECT count(DISTINCT Month) FROM "Date") FROM n

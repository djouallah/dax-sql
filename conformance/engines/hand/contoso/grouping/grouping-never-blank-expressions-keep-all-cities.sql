-- Every city and Customer's blank row; ISFILTERED(City) and ISCROSSFILTERED(Sales[Qty]) true
-- under a city group, ISFILTERED(Color) false.
WITH f AS (SELECT c.City, s.Amount FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL)
SELECT ci.City, true AS f, true AS cf, false AS pf,
       (SELECT sum(Amount) FROM f WHERE f.City IS NOT DISTINCT FROM ci.City) AS s
FROM ci

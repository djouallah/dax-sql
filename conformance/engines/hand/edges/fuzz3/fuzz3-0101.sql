-- per city (Customer's blank row with the blank city):
-- m0 the average sales per customer (its keys, the blank row's too) over the city's sales against all
--    targets (Customer reaches no target), m1 2 x lines + the city's customers (the blank row not counted
--    by COUNTROWS), m2 the distinct formats of the profiles (nothing reaches them; with the blank)
WITH cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
s AS (
  SELECT c.City, c.CustomerKey AS ck, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
per_cust AS (SELECT City, ck, SUM(amt) AS a FROM s GROUP BY City, ck),
ta AS (SELECT SUM(Target) AS t FROM Target),
fmt AS (SELECT COUNT(DISTINCT Format) + 1 AS n FROM StoreProfile),
m AS (
  SELECT ci.City,
    (SELECT AVG(a) FROM per_cust p WHERE p.City IS NOT DISTINCT FROM ci.City) AS apc,
    (SELECT SUM(amt) FROM s WHERE s.City IS NOT DISTINCT FROM ci.City) AS sa,
    (SELECT COUNT(*) FROM s WHERE s.City IS NOT DISTINCT FROM ci.City) AS lines,
    (SELECT COUNT(*) FROM Customer c WHERE c.City IS NOT DISTINCT FROM ci.City) AS custs
  FROM cities ci
)
SELECT City,
  CASE WHEN sa IS NOT NULL AND sa <> 0 AND (SELECT t FROM ta) IS NOT NULL THEN apc / (sa / (SELECT t FROM ta)) END AS m0,
  lines * 2 + custs AS m1,
  (SELECT n FROM fmt) AS m2
FROM m

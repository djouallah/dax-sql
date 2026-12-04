-- Orders per customer (its Sales rows, blank when none): customers with 3 or more, and the largest.
WITH o AS (SELECT c.CustomerKey, (SELECT NULLIF(count(*), 0) FROM Sales s WHERE s.CustomerKey = c.CustomerKey) AS n FROM Customer c)
SELECT (SELECT NULLIF(count(*), 0) FROM o WHERE coalesce(n, 0) >= 3), (SELECT max(n) FROM o)

-- VALUES(Customer[City]): the cities and the blank row (Customer is on the one side of Sales), blank first.
WITH v AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL)
SELECT string_agg(coalesce(City, ''), ', ' ORDER BY lower(coalesce(City, '')), coalesce(City, '')) FROM v

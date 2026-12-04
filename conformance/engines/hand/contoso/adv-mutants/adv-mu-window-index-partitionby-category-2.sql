-- Name x category key x price (with Product's blank row): per key, the second by price descending.
WITH t AS (SELECT DISTINCT Name, CategoryKey, Price FROM Product UNION SELECT NULL, NULL, NULL),
r AS (SELECT *, row_number() OVER (PARTITION BY CategoryKey ORDER BY coalesce(Price, 0) DESC) AS rn FROM t)
SELECT Name, CategoryKey, Price FROM r WHERE rn = 2 ORDER BY CategoryKey NULLS FIRST

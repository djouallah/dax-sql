-- the four cities (with Customer's blank row) of the largest MIN(discount): ADDCOLUMNS' row context and
-- no context transition, so every city has the smallest discount of all sales; ties by city
WITH cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
m AS (SELECT ci.City, (SELECT MIN(Discount) FROM Sales) AS m0 FROM cities ci),
r AS (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, City COLLATE NOACCENT.NOCASE ASC NULLS FIRST) AS rk FROM m)
SELECT City, m0 FROM r WHERE rk <= 4

-- SUM with no context transition: the total quantity on every city (the blank one too); four by city ascending on the tie.
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
r AS (SELECT c.City, (SELECT sum(Qty) FROM Sales) AS m0 FROM c)
SELECT * FROM r QUALIFY row_number() OVER (ORDER BY m0 DESC NULLS LAST, City ASC NULLS FIRST) <= 4

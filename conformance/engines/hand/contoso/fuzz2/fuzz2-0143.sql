-- Quarter 2, price 60 (neither reaches Customer): per quarter in context, the customers
-- (DISTINCTCOUNT counts the Customer table's values, not its blank row).
WITH qs AS (SELECT DISTINCT Quarter FROM "Date" WHERE Quarter IN (2))
SELECT sum((SELECT count(DISTINCT Customer) FROM Customer)) FROM qs
HAVING sum(1) > 0

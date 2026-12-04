-- Per customer with the blank row: ISINSCOPE stays true unless the column's own filter is replaced or removed.
WITH g AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL)
SELECT Customer, true, false, false, true, false, false, true FROM g

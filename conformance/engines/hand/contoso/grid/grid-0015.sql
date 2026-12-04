-- Product's blank row (the one side of sales_product and returns_product) is a group too:
-- its Avg Price is blank, so b = BLANK + 1 = 1 keeps the row.
WITH g AS (SELECT ProductKey, avg(Price) AS m, count(*) AS n FROM Product GROUP BY ProductKey
           UNION ALL SELECT NULL, NULL, NULL)
SELECT ProductKey, m * 2, coalesce(m, 0) + 1, CASE WHEN n IS NULL THEN NULL ELSE coalesce(m, 0) END FROM g

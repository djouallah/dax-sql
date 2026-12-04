-- Product's blank row (the one side of sales_product and returns_product) is a group too:
-- its Product Count is blank, so b = BLANK + 1 = 1 keeps the row.
WITH g AS (SELECT CategoryKey, count(*) AS m FROM Product GROUP BY CategoryKey
           UNION ALL SELECT NULL, NULL)
SELECT CategoryKey, m * 2, coalesce(m, 0) + 1, CASE WHEN m IS NULL THEN NULL ELSE m END FROM g

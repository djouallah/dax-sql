-- ProductKey <> 3 keeps a blank key (blank is 0)
SELECT "Line Number", COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS v FROM Sales
WHERE "Unit Price" IN (111.75, 4.12) AND COALESCE(ProductKey, 0) <> 3 GROUP BY "Line Number"

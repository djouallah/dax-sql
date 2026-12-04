-- a blank Unit Price is <> 29.99 (none here)
SELECT "Line Number", COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS v FROM Sales WHERE "Unit Price" IS NULL OR "Unit Price" <> 29.99 GROUP BY "Line Number"

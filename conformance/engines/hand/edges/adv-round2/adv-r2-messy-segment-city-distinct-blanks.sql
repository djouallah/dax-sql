-- by Customer[Segment] (blank and the empty string two segments; Customer's blank row in the blank
-- one): distinct cities (a blank city counted as one, or not), VALUES of the city (the blank row's
-- blank among them), the customers and their keys
WITH cu AS (SELECT CustomerKey, Segment, City, false AS blank_row FROM Customer UNION ALL SELECT NULL, NULL, NULL, true),
m AS (
  SELECT Segment,
    COUNT(DISTINCT City) FILTER (NOT blank_row) + CASE WHEN bool_or(City IS NULL AND NOT blank_row) THEN 1 ELSE 0 END AS dc,
    NULLIF(COUNT(DISTINCT City), 0) AS dcnb,
    COUNT(DISTINCT City) + CASE WHEN bool_or(City IS NULL) THEN 1 ELSE 0 END AS vals,
    NULLIF(COUNT(*) FILTER (NOT blank_row), 0) AS customers,
    string_agg(CAST(CustomerKey AS VARCHAR), ',' ORDER BY CustomerKey) AS keys
  FROM cu GROUP BY Segment)
SELECT * FROM m
ORDER BY Segment COLLATE en_us NULLS FIRST, keys

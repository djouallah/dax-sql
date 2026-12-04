-- one row: DISTINCTCOUNT(CustomerKey) (a blank key counts as one value) over rows with Unit Price IN {149, 225}
SELECT NULLIF(COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END), 0) AS v
FROM Sales AS s
WHERE s."Unit Price" IN (149, 225)

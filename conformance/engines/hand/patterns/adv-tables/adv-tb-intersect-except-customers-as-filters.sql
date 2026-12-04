-- Customers buying in 2023 and in 2024, those of 2023 not back in 2024, the first group's sales
-- over all years, and 2024's sales of customers new that year. An empty count is blank.
WITH sa AS (
  SELECT s.CustomerKey, d.Year, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"),
c23 AS (SELECT DISTINCT CustomerKey FROM sa WHERE Year = 2023),
c24 AS (SELECT DISTINCT CustomerKey FROM sa WHERE Year = 2024),
b AS (SELECT CustomerKey FROM c23 INTERSECT SELECT CustomerKey FROM c24),
l AS (SELECT CustomerKey FROM c23 EXCEPT SELECT CustomerKey FROM c24),
n AS (SELECT CustomerKey FROM c24 EXCEPT SELECT CustomerKey FROM c23)
SELECT NULLIF((SELECT count(*) FROM b), 0), NULLIF((SELECT count(*) FROM l), 0),
  (SELECT sum(amt) FROM sa WHERE CustomerKey IN (SELECT CustomerKey FROM b)),
  (SELECT sum(amt) FROM sa WHERE Year = 2024 AND CustomerKey IN (SELECT CustomerKey FROM n))

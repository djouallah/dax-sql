-- By year, Sales filtering Customer both ways: the customers who bought (VALUES and CONCATENATEX of
-- countries see the blank Customer row when a sale's customer is missing; COUNTROWS and
-- DISTINCTCOUNT do not).
WITH f AS (
  SELECT d."Year", s.Quantity * s."Net Price" AS amt, s.CustomerKey, cu.CustomerKey AS ck, cu.Country
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey),
     countries AS (
  SELECT "Year", string_agg(COALESCE(Country, '') || '|', ',' ORDER BY Country NULLS FIRST) AS c
  FROM (SELECT DISTINCT "Year", Country FROM f) GROUP BY "Year")
SELECT f."Year", SUM(amt),
       COUNT(DISTINCT ck) + MAX(CASE WHEN ck IS NULL THEN 1 ELSE 0 END),
       COUNT(DISTINCT ck), COUNT(DISTINCT ck), any_value(countries.c)
FROM f JOIN countries ON countries."Year" = f."Year"
GROUP BY f."Year" ORDER BY f."Year"

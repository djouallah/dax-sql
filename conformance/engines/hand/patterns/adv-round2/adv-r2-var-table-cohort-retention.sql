-- Per country (and Customer's blank row): the 2023 customers, how many of them bought in 2024, and
-- their 2024 orders, as text (a blank count formats as empty).
WITH s AS (SELECT sa.*, c.Country, year(sa."Order Date") AS Year FROM Sales sa JOIN Customer c USING (CustomerKey)),
k AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL),
r AS (SELECT k.Country,
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM s WHERE s.Country = k.Country AND Year = 2023) AS n,
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM s WHERE s.Country = k.Country AND Year = 2024
     AND CustomerKey IN (SELECT CustomerKey FROM s s2 WHERE s2.Year = 2023)) AS b,
  (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM s WHERE s.Country = k.Country AND Year = 2024
     AND CustomerKey IN (SELECT CustomerKey FROM s s2 WHERE s2.Year = 2023)) AS o
  FROM k)
SELECT Country, coalesce(CAST(n AS VARCHAR), '') || '/' || coalesce(CAST(b AS VARCHAR), '') || '/' || coalesce(CAST(o AS VARCHAR), '')
FROM r ORDER BY Country NULLS FIRST

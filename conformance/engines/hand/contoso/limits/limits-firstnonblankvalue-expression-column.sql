-- FIRSTNONBLANKVALUE / LASTNONBLANKVALUE over the years (Date's blank row too, sorted first):
-- the first year's sales in months after June, the last year's sales when over 1000
WITH years AS (SELECT DISTINCT Year FROM Date UNION SELECT NULL),
     v AS (
       SELECT y.Year,
              (SELECT sum(s.Amount) FROM Sales s JOIN Date d ON d.Date = s.OrderDate
                WHERE d.Year IS NOT DISTINCT FROM y.Year AND d.Month > 6) AS f,
              (SELECT sum(s.Amount) FROM Sales s JOIN Date d ON d.Date = s.OrderDate
                WHERE d.Year IS NOT DISTINCT FROM y.Year) AS s
       FROM years y)
SELECT (SELECT f FROM v WHERE f IS NOT NULL ORDER BY Year NULLS FIRST LIMIT 1),
       (SELECT s FROM v WHERE s > 1000 ORDER BY Year DESC NULLS LAST LIMIT 1)

-- Per Year Month: distinct buying customers, and distinct customers who bought up to the month's last date.
WITH m AS (SELECT "Year Month" AS ym, max(Date) AS last FROM "Date" GROUP BY ALL),
r AS (
  SELECT m.ym,
         (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d."Year Month" = m.ym) AS c,
         (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s WHERE s."Order Date" <= m.last) AS cum
  FROM m)
SELECT * FROM r WHERE c IS NOT NULL OR cum IS NOT NULL ORDER BY ym

-- 2024 by Year Month, for the Current and PY calculation items: the running total up to the month's
-- last date, and (PY) up to the last date of the same month a year earlier.
WITH m AS (SELECT "Year Month" AS ym, Month, max(Date) AS last FROM "Date" WHERE Year = 2024 GROUP BY ALL),
py AS (SELECT m.ym, max(d.Date) AS last FROM m JOIN "Date" d ON d.Year = 2023 AND d.Month = m.Month GROUP BY ALL),
r AS (
  SELECT 'Current' AS ti, 0 AS o, m.ym, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s WHERE s."Order Date" <= m.last) AS cum FROM m
  UNION ALL
  SELECT 'PY', 1, py.ym, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s WHERE s."Order Date" <= py.last) FROM py)
SELECT ti, ym, cum FROM r WHERE cum IS NOT NULL ORDER BY ti, ym

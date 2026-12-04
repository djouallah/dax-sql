-- Cumulative buyers to the end of each fiscal quarter, at the fiscal year's opening (the day before it starts,
-- when the date table holds it) and at its closing (its last date in the date table).
WITH fq AS (SELECT "Fiscal Year" AS fy, "Fiscal Quarter" AS q, max(Date) AS qend FROM "Date" GROUP BY ALL),
fy AS (SELECT "Fiscal Year" AS fy, min(Date) AS fstart, max(Date) AS fend FROM "Date" GROUP BY ALL),
td AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
r AS (
  SELECT fq.fy, fq.q,
         (SELECT nullif(count(*), 0) FROM td WHERE first <= fq.qend) AS todate,
         (SELECT nullif(count(*), 0) FROM td WHERE first <= fy.fstart - 1
             AND (fy.fstart - 1) IN (SELECT Date FROM "Date")) AS opening,
         (SELECT nullif(count(*), 0) FROM td WHERE first <= fy.fend) AS closing
  FROM fq JOIN fy ON fy.fy = fq.fy)
SELECT * FROM r WHERE todate IS NOT NULL OR opening IS NOT NULL OR closing IS NOT NULL ORDER BY fy, q

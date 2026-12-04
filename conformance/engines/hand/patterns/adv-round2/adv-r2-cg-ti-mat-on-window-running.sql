-- By month of 2024: the running total from the first month of 2024. Under MAT and PY the item's
-- dates replace the Date filters and the window over the selected months adds no filter: the sales
-- of the year up to the month end, and of the same month a year earlier.
WITH m AS (SELECT YearMonth, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY ALL),
ms AS (SELECT d.YearMonth, sum(sa.Quantity * sa."Net Price") AS amt FROM Sales sa JOIN "Date" d ON d."Date" = sa."Order Date" GROUP BY ALL),
r AS (SELECT m.YearMonth,
  (SELECT sum(amt) FROM ms WHERE ms.YearMonth BETWEEN 202401 AND m.YearMonth) AS run,
  (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" > m.hi - INTERVAL 1 YEAR AND "Order Date" <= m.hi) AS mat,
  (SELECT sum(amt) FROM ms WHERE ms.YearMonth = m.YearMonth - 100) AS py
  FROM m)
SELECT * FROM r WHERE run IS NOT NULL OR mat IS NOT NULL OR py IS NOT NULL ORDER BY YearMonth

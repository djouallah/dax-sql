-- By month of 2023: the sales of the month before within 2023 (none for January); under YTD, of
-- each month of the year to date shifted back one: January up to the month before.
WITH m AS (SELECT DISTINCT YearMonth FROM "Date" WHERE Year = 2023),
ms AS (SELECT d.YearMonth, sum(sa.Quantity * sa."Net Price") AS amt FROM Sales sa JOIN "Date" d ON d."Date" = sa."Order Date" GROUP BY ALL),
r AS (SELECT m.YearMonth,
  (SELECT sum(amt) FROM ms WHERE ms.YearMonth = (SELECT max(YearMonth) FROM m p WHERE p.YearMonth < m.YearMonth)) AS prev,
  (SELECT sum(amt) FROM ms WHERE ms.YearMonth >= 202301 AND ms.YearMonth < m.YearMonth) AS prev_ytd
  FROM m)
SELECT * FROM r WHERE prev IS NOT NULL OR prev_ytd IS NOT NULL ORDER BY YearMonth

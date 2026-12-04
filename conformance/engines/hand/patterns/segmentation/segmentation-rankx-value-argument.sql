-- 2023 and 2024 by month: budget, and where it ranks (DESC, SKIP) among every Year Month's sales
-- under the year filter (months of other years blank, as 0).
WITH ms AS (
  SELECT d."Year Month", sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
  WHERE d.Year IN (2023, 2024) GROUP BY ALL),
ym AS (SELECT DISTINCT "Year Month", YearMonth FROM "Date" WHERE Year IN (2023, 2024)),
b AS (SELECT ym."Year Month", (SELECT sum(Budget) FROM Budget WHERE Budget.YearMonth = ym.YearMonth) AS budget FROM ym),
n AS (SELECT count(DISTINCT "Year Month") + 1 AS total FROM "Date")
SELECT b."Year Month", b.budget,
  1 + (SELECT count(*) FROM ms WHERE ms.s > coalesce(b.budget, 0))
    + CASE WHEN 0 > coalesce(b.budget, 0) THEN (SELECT total FROM n) - (SELECT count(*) FROM ms) ELSE 0 END
FROM b ORDER BY b."Year Month"

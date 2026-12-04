-- m0: [Margin] of every sale. m1: months whose [Customers No Blank] > 1000 (none: blank).
-- m2: the SWITCH's first true branch decides whether it is blank: 0, else [Sales vs Target].
WITH s AS (
  SELECT s.*, d.Month, s.Quantity * p.Weight AS w FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
tot AS (
  SELECT sum(Quantity * "Unit Price") AS amt, sum(Quantity * "Unit Cost") AS cost, count(DISTINCT CustomerKey) AS cnb,
    nullif(count(*), 0) AS n, min(Quantity) AS minq, sum(w) AS weight FROM s
),
tg AS (SELECT sum(Target) AS tsum, avg(Target) AS tavg FROM Target),
mo AS (SELECT Month, count(DISTINCT CustomerKey) AS cnb FROM s GROUP BY Month)
SELECT
  CASE WHEN amt IS NULL AND cost IS NULL THEN NULL ELSE coalesce(amt, 0) - coalesce(cost, 0) END,
  (SELECT nullif(count(*), 0) FROM mo WHERE cnb > 1000),
  CASE WHEN (CASE WHEN cnb > 100 THEN n WHEN minq < 10 THEN weight ELSE tavg END) IS NULL THEN 0
    ELSE CASE WHEN tsum IS NOT NULL AND tsum <> 0 THEN amt / tsum END END
FROM tot, tg

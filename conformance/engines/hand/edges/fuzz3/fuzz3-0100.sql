-- m0: YoY % at the total (all sales against those of the dates a year before the calendar's, 2023's)
-- over 1: the customers (with Customer's blank row: the sales of keys matching no customer) whose sales
-- top 1000, else the total cost; m1 an empty quarter: blank; m2 the targets
WITH s AS (SELECT s.*, s.Quantity * s."Unit Price" AS amt, c.CustomerKey AS ck FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
py AS (SELECT "Date" AS d FROM "Date" WHERE "Date" IN (SELECT "Date" - INTERVAL 1 YEAR FROM "Date")),
v AS (
  SELECT (SELECT SUM(amt) FROM s) AS cur, (SELECT SUM(amt) FROM s WHERE "Order Date" IN (SELECT d FROM py)) AS prev
),
big AS (
  SELECT NULLIF(COUNT(*), 0) AS n FROM (SELECT ck FROM s GROUP BY ck HAVING SUM(amt) > 1000)
)
SELECT
  CASE WHEN COALESCE(CASE WHEN v.prev IS NOT NULL AND v.prev <> 0 THEN (v.cur - v.prev) / v.prev END, 0) > 1
       THEN (SELECT n FROM big) ELSE (SELECT SUM(Quantity * "Unit Cost") FROM Sales) END AS m0,
  CAST(NULL AS DOUBLE) AS m1,
  (SELECT SUM(Target) FROM Target) AS m2
FROM v

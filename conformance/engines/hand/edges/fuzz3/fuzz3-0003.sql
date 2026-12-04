-- TOPN(2, SUMMARIZECOLUMNS('Date'[Month], CALCULATE(IF(MAX(Target) > 100, [Total Quantity],
-- [Big Customers]), DATESINPERIOD('Date'[Date], 2024-05-02, -12, MONTH))), m0 ASC).
-- The period (2023-05-03 to 2024-05-02) is a filter on the marked date table's key: it replaces
-- the month, so m0 is the same on every month; all months tie.
WITH per AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2024-05-02' - INTERVAL 12 MONTH AND "Date" <= DATE '2024-05-02'),
s AS (SELECT * FROM Sales WHERE "Order Date" IN (SELECT "Date" FROM per)),
v AS (
  SELECT CASE WHEN COALESCE((SELECT MAX(Target) FROM Target WHERE "Date" IN (SELECT "Date" FROM per)), 0) > 100
    THEN (SELECT SUM(Quantity) FROM s)
    ELSE (SELECT NULLIF(COUNT(*), 0) FROM Customer c
          WHERE COALESCE((SELECT SUM(Quantity * "Unit Price") FROM s WHERE s.CustomerKey = c.CustomerKey), 0) > 1000) END AS m0
),
mo AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
m AS (SELECT mo.Month, v.m0 FROM mo CROSS JOIN v WHERE v.m0 IS NOT NULL)
SELECT Month, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 ASC) AS r FROM m) WHERE r <= 2

-- SUMMARIZECOLUMNS(Product, Month, months other than 8 (the blank month kept), products "Twin A"
-- (or "zz-none"), SUMX(SUMMARIZE('Sales', Product), [Sales YoY %])): per product name and month,
-- this year's sales over the same month's the year before (both years of the calendar: the month in
-- 2023 and 2024 against the month in 2023), blank when the year before has none
WITH pr AS (SELECT DISTINCT Product FROM Product WHERE Product IN ('zz-none', 'Twin A')),
mo AS (SELECT Month FROM (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL) WHERE Month IS DISTINCT FROM 8),
s AS (
  SELECT p.Product, d.Month, d.Year, x.Quantity * x."Unit Price" AS amt
  FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Order Date"
),
b AS (
  SELECT pr.Product, mo.Month,
    (SELECT COUNT(*) FROM s WHERE s.Product = pr.Product AND s.Month IS NOT DISTINCT FROM mo.Month) AS n,
    (SELECT SUM(amt) FROM s WHERE s.Product = pr.Product AND s.Month IS NOT DISTINCT FROM mo.Month) AS cur,
    (SELECT SUM(amt) FROM s WHERE s.Product = pr.Product AND s.Month = mo.Month
       AND s.Year + 1 IN (SELECT Year FROM "Date" WHERE Month = mo.Month)) AS py
  FROM pr CROSS JOIN mo
),
m AS (
  SELECT Product, Month,
    CASE WHEN n > 0 AND py IS NOT NULL AND py <> 0 THEN (COALESCE(cur, 0) - py) / py END AS m0
  FROM b
)
SELECT * FROM m WHERE m0 IS NOT NULL

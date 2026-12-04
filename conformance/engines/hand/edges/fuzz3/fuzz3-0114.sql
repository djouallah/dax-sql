-- per product name (with Product's blank row), under Weekend = FALSE and SAMEPERIODLASTYEAR of all
-- dates (the calendar's year before: 2023): more than 1 line -> the largest discount; else the targets
-- of the name's brands (many to many, blank to blank) under 10 -> their average; else the average
-- sales per customer. The five largest, ties by name (accents and case ignored)
WITH names AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
pb AS (SELECT DISTINCT Product, Brand FROM Product UNION SELECT NULL, NULL),
dts AS (SELECT "Date" FROM "Date" WHERE Weekend = false AND "Date" IN (SELECT "Date" - INTERVAL 1 YEAR FROM "Date")),
s AS (
  SELECT p.Product, s.CustomerKey AS ck, s.Discount, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE s."Order Date" IN (SELECT "Date" FROM dts)
),
t AS (SELECT Brand, Target FROM Target WHERE "Date" IN (SELECT "Date" FROM dts)),
x AS (
  SELECT n.Product,
    (SELECT COUNT(*) FROM s WHERE s.Product IS NOT DISTINCT FROM n.Product) AS lines,
    (SELECT MAX(Discount) FROM s WHERE s.Product IS NOT DISTINCT FROM n.Product) AS md,
    (SELECT SUM(Target) FROM t WHERE EXISTS (SELECT 1 FROM pb WHERE pb.Product IS NOT DISTINCT FROM n.Product AND pb.Brand IS NOT DISTINCT FROM t.Brand)) AS sumt,
    (SELECT AVG(Target) FROM t WHERE EXISTS (SELECT 1 FROM pb WHERE pb.Product IS NOT DISTINCT FROM n.Product AND pb.Brand IS NOT DISTINCT FROM t.Brand)) AS avgt,
    (SELECT AVG(a) FROM (SELECT ck, SUM(amt) AS a FROM s WHERE s.Product IS NOT DISTINCT FROM n.Product GROUP BY ck)) AS apc
  FROM names n
),
m AS (
  SELECT Product, CASE WHEN lines > 1 THEN md WHEN COALESCE(sumt, 0) < 10 THEN avgt ELSE apc END AS m0 FROM x
),
r AS (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Product COLLATE NOACCENT.NOCASE ASC NULLS FIRST) AS rk FROM m)
SELECT Product, m0 FROM r WHERE rk <= 5

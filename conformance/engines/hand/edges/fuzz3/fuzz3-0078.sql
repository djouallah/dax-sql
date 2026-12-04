-- SUMMARIZECOLUMNS("m0", ..., "m1", ...): one row, over every row of the model.
-- m0 = IF(ISBLANK(DIVIDE(SUM(Quantity), [Avg Per Customer])), 0,
--        IF([Total Quantity] > 1000 || [Total Weight] not blank, [Total Weight], MAX(Target)))
--      + MAX(LEN of the first 2 characters of the cities joined by '|', [Lines]).
--   [Avg Per Customer]: AVERAGEX over every customer key (Customer's blank row: Sales' unmatched
--   keys) of its sales amount, blanks skipped. VALUES(Customer[City]) has the blank row and ''.
-- m1 = IF(ABS([Total Weight]) > 1, [Sales PY] * 2 + SUM(Target), MIN(Target)) under no filter:
--   SAMEPERIODLASTYEAR of every date, the dates a year back that Date holds.
WITH s AS (
  SELECT f."Quantity" AS qty, f."Quantity" * f."Unit Price" AS amt, f."Quantity" * p."Weight" AS w,
         c."CustomerKey" AS ck, f."Order Date" AS dt
  FROM Sales f
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
),
apc AS (SELECT avg(a) AS a FROM (SELECT sum(amt) AS a FROM s GROUP BY ck)),
cities AS (SELECT "City" AS city FROM Customer UNION SELECT NULL),
cat AS (SELECT length(left(upper(string_agg(coalesce(city, ''), '|' ORDER BY city ASC NULLS FIRST)), 2)) AS l FROM cities),
py AS (SELECT DISTINCT ("Date" - INTERVAL 1 YEAR)::date AS dt FROM "Date"),
x AS (
  SELECT sum(qty) AS q, sum(w) AS w, count(*) AS lines, sum(amt) FILTER (WHERE dt IN (SELECT dt FROM py WHERE dt IN (SELECT "Date" FROM "Date"))) AS amt_py
  FROM s
)
SELECT
  CASE WHEN x.q IS NULL OR a.a IS NULL OR a.a = 0 THEN 0
       WHEN x.q > 1000 OR x.w IS NOT NULL THEN x.w
       ELSE (SELECT max("Target") FROM Target) END
  + greatest(c.l, x.lines) AS m0,
  CASE WHEN abs(x.w) > 1 THEN coalesce(x.amt_py, 0) * 2 + (SELECT coalesce(sum("Target"), 0) FROM Target)
       ELSE (SELECT min("Target") FROM Target) END AS m1
FROM x, apc a, cat c

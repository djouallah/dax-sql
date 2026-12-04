-- SUMMARIZECOLUMNS(Date[Year], m0): m0 = CALCULATE(SWITCH(...), PARALLELPERIOD(Date[Date], -1, YEAR)):
-- the year before the row's (inside Date; empty for the first year, so m0 is blank and dropped).
-- In those dates: A = SWITCH(TRUE(), [Sales vs Target] > 1, SUM(Quantity), COUNTROWS(Sales) < 100,
-- AVERAGE(Unit Price), [Total Quantity]); A > 0 -> the average target from 1999-01-01 to
-- 2023-09-08 (DATESBETWEEN replaces the dates; a decimal: 4 places); COUNTROWS(...) < 0 never;
-- else DIVIDE([Avg Per Customer], [Share In Scope] = 1).
WITH yrs AS (
  SELECT "Year" AS yr,
    (date_trunc('year', min("Date")) - INTERVAL 1 YEAR)::date AS p0,
    (date_trunc('year', max("Date")) - INTERVAL 1 DAY)::date AS p1
  FROM "Date" GROUP BY "Year"
),
s AS (
  SELECT d."Date" AS dt, f."Quantity" AS qty, f."Unit Price" AS price,
         f."Quantity" * f."Unit Price" AS amt, c."CustomerKey" AS ck
  FROM Sales f JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
),
t AS (SELECT d."Date" AS dt, t."Target" AS tgt FROM Target t JOIN "Date" d ON d."Date" = t."Date"),
b AS (SELECT round(avg(tgt), 4) AS b FROM t WHERE dt BETWEEN DATE '1999-01-01' AND DATE '2023-09-08'),
x AS (
  SELECT y.yr,
    (SELECT sum(amt) FROM s WHERE s.dt BETWEEN y.p0 AND y.p1) AS amt,
    (SELECT sum(tgt) FROM t WHERE t.dt BETWEEN y.p0 AND y.p1) AS tamt,
    (SELECT sum(qty) FROM s WHERE s.dt BETWEEN y.p0 AND y.p1) AS qty,
    (SELECT count(*) FROM s WHERE s.dt BETWEEN y.p0 AND y.p1) AS n,
    (SELECT avg(price) FROM s WHERE s.dt BETWEEN y.p0 AND y.p1) AS avgp,
    (SELECT avg(a) FROM (SELECT sum(amt) AS a FROM s WHERE s.dt BETWEEN y.p0 AND y.p1 GROUP BY ck)) AS apc
  FROM yrs y
),
r AS (
  SELECT yr,
    CASE WHEN CASE WHEN tamt IS NOT NULL AND tamt <> 0 AND coalesce(amt, 0) / tamt > 1 THEN qty
                   WHEN n < 100 THEN avgp
                   ELSE qty END > 0 THEN (SELECT b FROM b)
         ELSE apc END AS m0
  FROM x
)
SELECT yr, m0 FROM r WHERE m0 IS NOT NULL

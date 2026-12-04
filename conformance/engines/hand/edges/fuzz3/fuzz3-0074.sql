-- TOPN(4, ADDCOLUMNS(VALUES(Customer[Segment]), m0), [m0] DESC, Segment ASC). VALUES has the
-- blank (a customer with none, and Customer's blank row) and ''. TOPN sorts a blank m0 as 0,
-- the blank segment before ''; it keeps every row tied with the fourth.
-- Measures and CALCULATE turn the segment's row into a filter; SUM(Sales[Discount]) does not.
-- m0 = SWITCH(TRUE(),
--   lines on DATEADD(every date, -1 quarter) > 100 -> avg unit price, months 3/1/10, Céladon;
--   total discount (no transition) < 100 -> SWITCH(TRUE(), [Sales Amount] > 1000 -> min quantity
--     in DATESINPERIOD(2024-03-24, -3 quarters); COUNTROWS(Product) < 0 never; [Share In Scope] = 1);
--   ABS([Sales YoY %]): this year vs SAMEPERIODLASTYEAR, over every date)
WITH s AS (
  SELECT c."Segment" AS seg, d."Date" AS dt, d."Month" AS mo, p."Color" AS color,
         f."Unit Price" AS price, f."Quantity" AS qty, f."Quantity" * f."Unit Price" AS amt
  FROM Sales f
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  JOIN "Date" d ON d."Date" = f."Order Date"
),
segs AS (SELECT "Segment" AS seg FROM Customer UNION SELECT NULL),
dq AS (SELECT DISTINCT (d."Date" - INTERVAL 3 MONTH)::date AS dt FROM "Date" d),
dq2 AS (SELECT dt FROM dq WHERE dt IN (SELECT "Date" FROM "Date")),
py AS (SELECT DISTINCT (d."Date" - INTERVAL 1 YEAR)::date AS dt FROM "Date" d),
py2 AS (SELECT dt FROM py WHERE dt IN (SELECT "Date" FROM "Date")),
disc AS (SELECT sum("Discount") AS d FROM Sales),
x AS (
  SELECT g.seg,
    (SELECT count(*) FROM s WHERE s.seg IS NOT DISTINCT FROM g.seg AND s.dt IN (SELECT dt FROM dq2)) AS lines_q,
    (SELECT avg(price) FROM s WHERE s.seg IS NOT DISTINCT FROM g.seg AND s.mo IN (3, 1, 10) AND s.color = 'Céladon') AS v1,
    (SELECT sum(amt) FROM s WHERE s.seg IS NOT DISTINCT FROM g.seg) AS amt,
    (SELECT min(qty) FROM s WHERE s.seg IS NOT DISTINCT FROM g.seg
       AND s.dt > DATE '2024-03-24' - INTERVAL 9 MONTH AND s.dt <= DATE '2024-03-24') AS minq,
    (SELECT sum(amt) FROM s WHERE s.seg IS NOT DISTINCT FROM g.seg AND s.dt IN (SELECT dt FROM py2)) AS amt_py
  FROM segs g
),
r AS (
  SELECT seg,
    CASE WHEN coalesce(lines_q, 0) > 100 THEN v1
         WHEN coalesce((SELECT d FROM disc), 0) < 100 THEN
           CASE WHEN coalesce(amt, 0) > 1000 THEN minq ELSE 1 END
         ELSE abs(CASE WHEN amt_py IS NOT NULL AND amt_py <> 0 THEN (coalesce(amt, 0) - amt_py) / amt_py END)
    END AS m0
  FROM x
)
SELECT seg, m0 FROM (
  SELECT seg, m0, rank() OVER (ORDER BY coalesce(m0, 0) DESC, seg ASC NULLS FIRST) AS rk FROM r)
WHERE rk <= 4

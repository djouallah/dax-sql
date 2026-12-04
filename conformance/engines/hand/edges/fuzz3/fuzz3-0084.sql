-- SUMMARIZECOLUMNS(Date[Weekend], Product[Product], m0, m1): (weekend, product) pairs with Sales
-- rows (others give blanks, dropped). Customer is cross-filtered by the pair's Sales rows (both
-- directions; its blank row for a row with no matching customer).
-- m0: if that leaves one segment and it is "Retail", [Sales YTD]: DATESYTD replaces every Date
--   filter: Jan 1 of the year of the pair's last date to that date; else AVERAGE(Unit Price).
-- m1: ABS([Margin %]).
WITH s AS (
  SELECT d."Weekend" AS wk, p."Product" AS product, d."Date" AS dt, f."Unit Price" AS price,
         f."Quantity" * f."Unit Price" AS amt, f."Quantity" * f."Unit Cost" AS cost, c."Segment" AS seg
  FROM Sales f
  JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
),
lastd AS (SELECT "Weekend" AS wk, max("Date") AS d1 FROM "Date" GROUP BY ALL),
g AS (
  SELECT wk, product, avg(price) AS avgp, sum(amt) AS amt, sum(cost) AS cost,
         count(DISTINCT coalesce(seg, '<blank>')) AS nseg, max(seg) AS seg
  FROM s GROUP BY ALL
),
r AS (
  SELECT g.wk, g.product,
    CASE WHEN g.nseg = 1 AND g.seg = 'Retail'
         THEN (SELECT sum(s.amt) FROM s, lastd l WHERE l.wk = g.wk AND s.product IS NOT DISTINCT FROM g.product
                 AND s.dt BETWEEN make_date(year(l.d1), 1, 1) AND l.d1)
         ELSE g.avgp END AS m0,
    CASE WHEN g.amt <> 0 THEN abs((coalesce(g.amt, 0) - coalesce(g.cost, 0)) / g.amt) END AS m1
  FROM g
)
SELECT wk, product, m0, m1 FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

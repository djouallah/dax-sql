-- SUMMARIZECOLUMNS(Date[Year], Product[Color], m0, m1, m2): every (year, color) pair, blank ones
-- dropped. Under the pair: Sales by order date and product; Target by date and, through the many to
-- many brand relationship, the brands of the color's products (a blank brand matches a Target
-- row with none); Customer cross-filtered by the
-- pair's Sales rows (its blank row for a row with no matching customer).
-- m0: ISINSCOPE(Date[Weekend]) is false, so [Target Amount] > 1000 ->
--   SUMX(VALUES(Store[Store]), AVERAGE(Target)) (no transition: the stores, with the blank row,
--   times the pair's average target, a decimal: 4 places); else [Sales YoY %] > 100 ->
--   [Avg Per Customer]; else DISTINCTCOUNT(Customer[Segment]).
-- m1: DATESBETWEEN(2024-03-12, 2024-01-18) is empty: blank. m2: [Total Weight].
WITH s AS (
  SELECT d."Year" AS yr, p."Color" AS color, f."Quantity" * f."Unit Price" AS amt,
         f."Quantity" * p."Weight" AS w, f."CustomerKey" AS fck, c."CustomerKey" AS ck, c."Segment" AS seg
  FROM Sales f
  JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
),
colors AS (SELECT "Color" AS color FROM Product UNION SELECT NULL),
cb AS (SELECT DISTINCT "Color" AS color, "Brand" AS brand FROM Product UNION SELECT NULL, NULL),  -- with Product's blank row
t AS (SELECT d."Year" AS yr, t."Brand" AS brand, t."Target" AS tgt FROM Target t JOIN "Date" d ON d."Date" = t."Date"),
nst AS (SELECT count(*) AS n FROM (SELECT "Store" FROM Store UNION SELECT NULL)),
yrs AS (SELECT DISTINCT "Year" AS yr FROM "Date"),
x AS (
  SELECT y.yr, c.color,
    (SELECT sum(tgt) FROM t WHERE t.yr = y.yr AND EXISTS (SELECT 1 FROM cb WHERE cb.color IS NOT DISTINCT FROM c.color AND cb.brand IS NOT DISTINCT FROM t.brand)) AS tamt,
    (SELECT round(avg(tgt), 4) FROM t WHERE t.yr = y.yr AND EXISTS (SELECT 1 FROM cb WHERE cb.color IS NOT DISTINCT FROM c.color AND cb.brand IS NOT DISTINCT FROM t.brand)) AS tavg,
    (SELECT sum(amt) FROM s WHERE s.yr = y.yr AND s.color IS NOT DISTINCT FROM c.color) AS amt,
    (SELECT sum(amt) FROM s WHERE s.yr = y.yr - 1 AND s.color IS NOT DISTINCT FROM c.color) AS amt_py,
    (SELECT avg(a) FROM (SELECT sum(amt) AS a FROM s WHERE s.yr = y.yr AND s.color IS NOT DISTINCT FROM c.color GROUP BY ck)) AS apc,
    (SELECT nullif(count(DISTINCT coalesce(seg, '<blank>')), 0) FROM s WHERE s.yr = y.yr AND s.color IS NOT DISTINCT FROM c.color) AS nseg,
    (SELECT sum(w) FROM s WHERE s.yr = y.yr AND s.color IS NOT DISTINCT FROM c.color) AS w
  FROM yrs y CROSS JOIN colors c
),
r AS (
  SELECT yr, color,
    CASE WHEN tamt > 1000 THEN (SELECT n FROM nst) * tavg
         WHEN amt_py IS NOT NULL AND amt_py <> 0 AND (coalesce(amt, 0) - amt_py) / amt_py > 100 THEN apc
         ELSE nseg END AS m0,
    NULL::double AS m1, w AS m2
  FROM x
)
SELECT yr, color, m0, m1, m2 FROM r WHERE m0 IS NOT NULL OR m2 IS NOT NULL

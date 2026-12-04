-- PY: the year before (none before the Date table's first year); YoY: cur - PY when both are
-- there; YoY %: YoY / PY.
WITH yrs AS (SELECT DISTINCT Year FROM "Date"),
s AS (SELECT d.Year, sum(sa.Quantity * sa."Net Price") - sum(sa.Quantity * sa."Unit Cost") AS margin, count(DISTINCT sa."Order Number") AS orders
      FROM Sales sa JOIN "Date" d ON d."Date" = sa."Order Date" GROUP BY d.Year),
v AS (
  SELECT y.Year, cur.margin AS cm, cur.orders AS co,
    CASE WHEN y.Year - 1 IN (SELECT Year FROM yrs) THEN py.margin END AS pm,
    CASE WHEN y.Year - 1 IN (SELECT Year FROM yrs) THEN py.orders END AS po
  FROM yrs y LEFT JOIN s cur ON cur.Year = y.Year LEFT JOIN s py ON py.Year = y.Year - 1),
w AS (SELECT Year, pm, po, cm - pm AS ym, co - po AS yo FROM v),
r AS (
  SELECT Year, 'PY' AS item, pm AS m, po AS o FROM w
  UNION ALL SELECT Year, 'YoY', ym, yo FROM w
  UNION ALL SELECT Year, 'YoY %', ym / NULLIF(pm, 0), yo / NULLIF(po, 0) FROM w)
SELECT Year, item, m, o FROM r WHERE m IS NOT NULL OR o IS NOT NULL
ORDER BY Year, item

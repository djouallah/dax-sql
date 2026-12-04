-- SUMMARIZE('Target', 'Store'[Store], 'Date'[Year], m0, m1): Target rows by their store (blank: no
-- known store) and year; the measures under the group's rows. Sales see the group's stores (and,
-- through DATESYTD, January 1 of the year to the group's last target date); Product is not filtered
-- by Target (the Brand relationship runs from Product to Target).
-- m0: [Target Amount] - the group's formats (Store filters StoreProfile one-to-one: a store's
--   profile's format; none for a store with no profile, StoreProfile's blank row is not reached;
--   the Store blank row reaches the profiles of no known store) whose Sales YTD of products named >= "Naïve Notebook" (a
--   case- and accent-insensitive comparison) > 100; none: blank.
-- m1: Weekend not in scope; SELECTEDVALUE(Product) blank (not "Café Crème Mug"): Margin % of the
--   year-to-date sales.
WITH g AS (
  SELECT st.Store, d.Year, MAX(d."Date") AS last, SUM(t.Target) AS tgt,
    COUNT(sp.StoreKey) > 0
      OR (st.Store IS NULL AND EXISTS (SELECT 1 FROM StoreProfile u WHERE u.StoreKey NOT IN (SELECT StoreKey FROM Store))) AS has_profile
  FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  GROUP BY st.Store, d.Year
),
s AS (
  SELECT st.Store, x."Order Date" AS dt, p.Product,
    x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey LEFT JOIN Product p ON p.ProductKey = x.ProductKey
),
b AS (
  SELECT g.Store, g.Year, g.tgt, g.has_profile,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM g.Store AND s.dt BETWEEN make_date(g.Year, 1, 1) AND g.last
       AND lower(strip_accents(s.Product)) >= lower(strip_accents('Naïve Notebook'))) AS ytd_n,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM g.Store AND s.dt BETWEEN make_date(g.Year, 1, 1) AND g.last) AS amt,
    (SELECT SUM(cost) FROM s WHERE s.Store IS NOT DISTINCT FROM g.Store AND s.dt BETWEEN make_date(g.Year, 1, 1) AND g.last) AS cost
  FROM g
)
SELECT Store, Year,
  CASE WHEN tgt IS NULL AND NOT (has_profile AND COALESCE(ytd_n > 100, false)) THEN NULL
    ELSE COALESCE(tgt, 0) - CASE WHEN has_profile AND COALESCE(ytd_n, 0) > 100 THEN 1 ELSE 0 END END AS m0,
  CASE WHEN amt <> 0 THEN (COALESCE(amt, 0) - COALESCE(cost, 0)) / amt END AS m1
FROM b

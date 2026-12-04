-- Quarter x Weekend (pairs in Date, and the blank row: on the ship date relationship it holds
-- the sales not shipped) x product name (blank: the product of no name and the blank
-- row). Target reaches Product many-to-many on Brand (the blank
-- name holds the blank row, whose blank brand reaches the targets of no brand). SAMEPERIODLASTYEAR on the marked date table
-- replaces every Date filter with the group's dates a year back. Format <> "zz-none" keeps every
-- format. MAX of two values takes a blank as 0 (blank only when both are). m1: MAX has no context transition: the group's max quantity once per country of its sales
-- (blank for unmatched stores).
WITH b AS (
  SELECT p.Product, p.Brand, s."Order Date" AS od, s."Ship Date" AS sd, s.Quantity AS qty,
    s.Quantity * s."Unit Price" AS amt, co.Country
  FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
),
g AS (SELECT DISTINCT Quarter, Weekend FROM "Date" UNION SELECT NULL, NULL),
names AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
v AS (
  SELECT g.Quarter, n.Product, g.Weekend,
    (SELECT sum(amt) FROM b JOIN "Date" d ON d."Date" = b.od
       WHERE d.Quarter = g.Quarter AND d.Weekend = g.Weekend AND b.Product IS NOT DISTINCT FROM n.Product) AS sales,
    (SELECT sum(t.Target) FROM Target t JOIN "Date" d ON d."Date" = t."Date"
       WHERE d.Quarter = g.Quarter AND d.Weekend = g.Weekend
         AND EXISTS (SELECT 1 FROM (SELECT Product, Brand FROM Product UNION ALL SELECT NULL, NULL) p
                     WHERE p.Product IS NOT DISTINCT FROM n.Product AND p.Brand IS NOT DISTINCT FROM t.Brand)) AS tgt,
    (SELECT nullif(count(*), 0) FROM b
       WHERE b.sd IS NULL AND b.Product IS NOT DISTINCT FROM n.Product
         AND b.od IN (SELECT CAST(d."Date" - INTERVAL 1 YEAR AS DATE) FROM "Date" d WHERE d.Quarter = g.Quarter AND d.Weekend = g.Weekend)
         AND b.od IN (SELECT "Date" FROM "Date")) AS unshipped_py,
    (SELECT count(DISTINCT coalesce(b.Country, chr(0))) * max(b.qty) FROM b JOIN "Date" d ON d."Date" = b.od
       WHERE d.Quarter = g.Quarter AND d.Weekend = g.Weekend AND b.Product IS NOT DISTINCT FROM n.Product) AS m1,
    (SELECT sum(amt) FROM b LEFT JOIN "Date" d ON d."Date" = b.sd
       WHERE d.Quarter IS NOT DISTINCT FROM g.Quarter AND d.Weekend IS NOT DISTINCT FROM g.Weekend
         AND b.Product IS NOT DISTINCT FROM n.Product) AS m2
  FROM g, names n
), r AS (
  SELECT Quarter, Product, Weekend,
    CASE WHEN ratio IS NULL AND unshipped_py IS NULL THEN NULL
      ELSE greatest(coalesce(ratio, 0), coalesce(unshipped_py, 0)) END AS m0, m1, m2
  FROM (SELECT *, CASE WHEN tgt IS NOT NULL AND tgt <> 0 THEN sales / tgt END AS ratio FROM v)
)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL

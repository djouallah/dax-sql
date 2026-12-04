-- per weekend value (and the Date table's blank row): RANKX over every region (and the blank row) of
-- [Sales Amount] + IF([Big Customers] > 1000 OR [Sales vs Target] not blank, [Target Amount],
-- MAX(Unit Price)); the current value is the weekend's (no region filter): rank = 1 + regions above
-- it (blank as 0). MAX('Sales'[Unit Price]) is not in a measure: no context transition, so it is
-- taken in the query's filter context (no filter): every sale's. TOPN(2) by rank DESC, then Weekend ASC (blank first).
WITH s AS (
  SELECT d.Weekend, r.Region, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, s."Unit Price" AS up
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
), t AS (
  SELECT d.Weekend, r.Region, t.Target
  FROM Target t JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN Store st ON st.StoreKey = t.StoreKey LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
),
w AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
rg AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
-- cells: per weekend, each region (all_r false) and the weekend as a whole (all_r true)
cells AS (
  SELECT w.Weekend, rg.Region, false AS all_r FROM w, rg
  UNION ALL SELECT w.Weekend, NULL, true FROM w
), m AS (
  SELECT x.Weekend, x.Region, x.all_r,
    (SELECT sum(amt) FROM s WHERE s.Weekend IS NOT DISTINCT FROM x.Weekend AND (x.all_r OR s.Region IS NOT DISTINCT FROM x.Region)) AS sales,
    (SELECT sum(Target) FROM t WHERE t.Weekend IS NOT DISTINCT FROM x.Weekend AND (x.all_r OR t.Region IS NOT DISTINCT FROM x.Region)) AS tgt,
    (SELECT max("Unit Price") FROM Sales) AS maxup,
    (SELECT count(*) FROM (SELECT s.CustomerKey FROM s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
       WHERE s.Weekend IS NOT DISTINCT FROM x.Weekend AND (x.all_r OR s.Region IS NOT DISTINCT FROM x.Region)
       GROUP BY s.CustomerKey HAVING sum(amt) > 1000)) AS big
  FROM cells x
), e AS (
  SELECT Weekend, Region, all_r,
    CASE WHEN big > 1000 OR (sales IS NOT NULL AND tgt IS NOT NULL AND tgt <> 0)
      THEN CASE WHEN sales IS NULL AND tgt IS NULL THEN NULL ELSE coalesce(sales, 0) + coalesce(tgt, 0) END
      ELSE CASE WHEN sales IS NULL AND maxup IS NULL THEN NULL ELSE coalesce(sales, 0) + coalesce(maxup, 0) END
    END AS v
  FROM m
), rk AS (
  SELECT cur.Weekend,
    1 + (SELECT count(*) FROM e WHERE NOT e.all_r AND e.Weekend IS NOT DISTINCT FROM cur.Weekend
           AND coalesce(e.v, 0) > coalesce(cur.v, 0)) AS m0
  FROM e cur WHERE cur.all_r
)
SELECT Weekend, m0 FROM rk
QUALIFY rank() OVER (ORDER BY m0 DESC, Weekend ASC NULLS FIRST) <= 2

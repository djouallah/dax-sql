-- SUMMARIZE(Target, StoreProfile[Format], Region[Region], [Margin], DISTINCTCOUNT(Date[Quarter])):
-- the (format, region) pairs Target's rows reach (an unmatched store: the blank rows); each group
-- filters by its Target rows (their dates and stores): Margin over the Sales rows with one of the
-- group's (date, store) pairs, the distinct quarters of the group's dates.
WITH s AS (
  SELECT x.*, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost, x.Quantity * p.Weight AS wt,
    c.CustomerKey AS ck, p.Product, p.Brand, p.Color, c.Segment, c.City, st.Store, sp.Format, co.Country, r.Region,
    d."Date" AS dk, d.Year, d.Quarter, d.Month, d.Weekend
  FROM Sales x
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
t AS (
  SELECT sp.Format, r.Region, d."Date" AS dk, d.Quarter, st.StoreKey AS sk FROM Target t
  LEFT JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN Store st ON st.StoreKey = t.StoreKey LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey LEFT JOIN Region r ON r.RegionKey = co.RegionKey
),
ss AS (SELECT s.*, st.StoreKey AS sk FROM s LEFT JOIN Store st ON st.StoreKey = s.StoreKey),
g AS (SELECT Format, Region, count(DISTINCT Quarter) AS nq FROM t GROUP BY Format, Region),
m AS (
  SELECT g.Format, g.Region, g.nq,
    (SELECT sum(amt) FROM ss WHERE EXISTS (SELECT 1 FROM t WHERE t.Format IS NOT DISTINCT FROM g.Format AND t.Region IS NOT DISTINCT FROM g.Region
       AND t.dk IS NOT DISTINCT FROM ss.dk AND t.sk IS NOT DISTINCT FROM ss.sk)) AS a,
    (SELECT sum(cost) FROM ss WHERE EXISTS (SELECT 1 FROM t WHERE t.Format IS NOT DISTINCT FROM g.Format AND t.Region IS NOT DISTINCT FROM g.Region
       AND t.dk IS NOT DISTINCT FROM ss.dk AND t.sk IS NOT DISTINCT FROM ss.sk)) AS c
  FROM g
)
SELECT Format, Region, CASE WHEN a IS NULL AND c IS NULL THEN NULL ELSE coalesce(a, 0) - coalesce(c, 0) END, nq
FROM m

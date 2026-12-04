-- under the Europe role (Region = Europe filters Country, Store, and the sales and targets of its
-- stores; facts of no store are not seen): Sales Amount, Target Amount and their ratio per Country,
-- with the grand total of what the role keeps
WITH vis AS (
  SELECT st.StoreKey, c.Country
  FROM Store AS st
  JOIN Country AS c ON c.CountryKey = st.CountryKey
  JOIN Region AS r ON r.RegionKey = c.RegionKey
  WHERE r.Region = 'Europe'
), f AS (
  SELECT v.Country, s.Quantity * s."Unit Price" AS amt, NULL::DECIMAL(18, 4) AS tgt
  FROM Sales AS s JOIN vis AS v ON v.StoreKey = s.StoreKey
  UNION ALL
  SELECT v.Country, NULL, t.Target
  FROM Target AS t JOIN vis AS v ON v.StoreKey = t.StoreKey
), core AS (
  SELECT Country, grouping(Country) = 1 AS rt, SUM(amt) AS amt, SUM(tgt) AS tgt
  FROM f GROUP BY ROLLUP (Country)
)
SELECT Country, rt, amt, tgt, CASE WHEN tgt IS NULL OR tgt = 0 THEN NULL ELSE amt / tgt END
FROM core
WHERE amt IS NOT NULL OR tgt IS NOT NULL
ORDER BY rt DESC, lower(Country) NULLS FIRST

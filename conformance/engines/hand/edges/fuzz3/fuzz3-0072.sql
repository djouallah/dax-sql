-- TOPN(1, SUMMARIZECOLUMNS(Region[Region], m0), [m0], ASC). The region filters Store, Sales and
-- Target, and Customer through Sales (both directions; the blank customer row not among them).
-- m0 = MAXX over those segments of SUMX(VALUES(Date[Month]), AVERAGE(Target)): no context
-- transition, so each term is the region's average target (a decimal: 4 places), times the months
-- Date shows (with its blank row); blank when the region has no customer or no target.
WITH st AS (
  SELECT s."StoreKey" AS sk, r."Region" AS region
  FROM Store s JOIN Country c ON c."CountryKey" = s."CountryKey" JOIN Region r ON r."RegionKey" = c."RegionKey"
),
regions AS (SELECT "Region" AS region FROM Region UNION SELECT NULL),
tg AS (SELECT st.region, round(avg(t."Target"), 4) AS a FROM Target t LEFT JOIN st ON st.sk = t."StoreKey" GROUP BY ALL),
cu AS (SELECT DISTINCT st.region FROM Sales f LEFT JOIN st ON st.sk = f."StoreKey" JOIN Customer c ON c."CustomerKey" = f."CustomerKey"),
nm AS (SELECT count(*) AS n FROM (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL)),
r AS (
  SELECT g.region, tg.a * nm.n AS m0
  FROM regions g JOIN tg ON tg.region IS NOT DISTINCT FROM g.region
  JOIN cu ON cu.region IS NOT DISTINCT FROM g.region, nm
  WHERE tg.a IS NOT NULL
)
SELECT region, m0 FROM r WHERE m0 = (SELECT min(m0) FROM r)

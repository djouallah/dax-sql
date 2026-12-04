-- role Europe: Region filtered to Europe, through Country and Store to Sales and Target (not to
-- Customer: the both-ways relationship does not carry security). ALL('Region'[Region]) under the role
-- holds only Europe: INDEX(2, ...) is no row, so no store, no target: AVERAGE of no target is blank
-- and m0 is blank. m1: no context transition, DISTINCTCOUNT of every city (a blank city counts).
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
rg AS (SELECT Region, row_number() OVER (ORDER BY Region DESC) AS i FROM Region WHERE Region = 'Europe'),
t AS (
  SELECT t.Target FROM Target t JOIN Store st ON st.StoreKey = t.StoreKey JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey WHERE r.Region IN (SELECT Region FROM rg WHERE i = 2)
)
SELECT q.Quarter,
  (SELECT avg(Target) FROM t) * (SELECT sum(Target) FROM t) AS m0,
  (SELECT count(DISTINCT City) + max(CASE WHEN City IS NULL THEN 1 ELSE 0 END) FROM Customer) AS m1
FROM q

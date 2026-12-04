-- StoreProfile[Format] x Country[Country] (blank rows included; "" and NULL formats apart). The
-- one-to-one, both ways: a profile filters its store, StoreProfile's blank row the stores no
-- profile has and Store's blank row (the sales and targets of keys Store lacks); a store filters
-- its profile, Store's blank row StoreProfile's blank row and the profiles of keys Store lacks;
-- a profile of a key Store lacks reaches no store. Country filters Store (Store's blank row in Country's blank row). COUNTROWS leaves the
-- blank rows out; SELECTEDVALUE of the format is blank only when a blank format is visible.
WITH st AS (  -- each store (and Store's blank row) with its country and its profile's format
  SELECT st.StoreKey, co.Country, p.StoreKey AS pk, p.Format
  FROM Store st
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN StoreProfile p ON p.StoreKey = st.StoreKey
  UNION ALL SELECT NULL, NULL, NULL, NULL
),
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
c AS (SELECT Country FROM Country UNION ALL SELECT NULL),
s AS (SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS u,
             s.Quantity * s."Unit Price" AS amt FROM Sales s),
t AS (SELECT CASE WHEN t.StoreKey IN (SELECT StoreKey FROM Store) THEN t.StoreKey END AS u, t.Target FROM Target t),
vis AS (  -- the stores visible under each format and country
  SELECT f.Format AS fmt, c.Country AS ctry, st.StoreKey, st.pk
  FROM f CROSS JOIN c
  JOIN st ON st.Country IS NOT DISTINCT FROM c.Country AND st.Format IS NOT DISTINCT FROM f.Format
)
SELECT f.Format, c.Country,
  f.Format IS NULL AND EXISTS (SELECT 1 FROM vis WHERE vis.fmt IS NULL AND vis.ctry IS NOT DISTINCT FROM c.Country
                                  AND (vis.pk IS NOT NULL OR vis.StoreKey IS NULL)) AS isblank,
  NULLIF((SELECT COUNT(pk) FROM vis WHERE vis.fmt IS NOT DISTINCT FROM f.Format AND vis.ctry IS NOT DISTINCT FROM c.Country)
   + CASE WHEN c.Country IS NULL THEN (SELECT COUNT(*) FROM StoreProfile p WHERE p.Format IS NOT DISTINCT FROM f.Format
                                         AND p.StoreKey NOT IN (SELECT StoreKey FROM Store)) ELSE 0 END, 0),
  (SELECT NULLIF(COUNT(StoreKey), 0) FROM vis WHERE vis.fmt IS NOT DISTINCT FROM f.Format AND vis.ctry IS NOT DISTINCT FROM c.Country),
  (SELECT SUM(amt) FROM s JOIN vis ON vis.StoreKey IS NOT DISTINCT FROM s.u
     WHERE vis.fmt IS NOT DISTINCT FROM f.Format AND vis.ctry IS NOT DISTINCT FROM c.Country),
  (SELECT SUM(Target) FROM t JOIN vis ON vis.StoreKey IS NOT DISTINCT FROM t.u
     WHERE vis.fmt IS NOT DISTINCT FROM f.Format AND vis.ctry IS NOT DISTINCT FROM c.Country)
FROM f CROSS JOIN c
ORDER BY f.Format NULLS FIRST, isblank, c.Country NULLS FIRST

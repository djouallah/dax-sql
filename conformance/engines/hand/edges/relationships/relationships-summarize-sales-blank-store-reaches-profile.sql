-- each order's lines reach Store (Store's blank row for keys it lacks), and Store reaches
-- StoreProfile through the one-to-one: a store its profile, Store's blank row only StoreProfile's
-- blank row (not the profile of a key Store lacks); COUNTROWS leaves the blank row out
WITH pairs AS (  -- a store and its profile; Store's blank row reaches only StoreProfile's blank row
  SELECT p.StoreKey AS pk, st.StoreKey AS sk FROM Store st LEFT JOIN StoreProfile p ON p.StoreKey = st.StoreKey
  UNION ALL SELECT NULL, NULL
),
sl AS (
  SELECT DISTINCT "Order Number" AS o, CASE WHEN StoreKey IN (SELECT StoreKey FROM Store) THEN StoreKey END AS u
  FROM Sales WHERE "Order Number" IN (1, 2, 9008, 9009)
),
pr AS (SELECT DISTINCT sl.o, pairs.pk FROM sl JOIN pairs ON pairs.sk IS NOT DISTINCT FROM sl.u),
o AS (SELECT DISTINCT o FROM sl)
SELECT o.o,
  (SELECT SUM(p.Floors) FROM pr JOIN StoreProfile p ON p.StoreKey = pr.pk WHERE pr.o = o.o),
  (SELECT NULLIF(COUNT(pr.pk), 0) FROM pr WHERE pr.o = o.o)
FROM o ORDER BY o.o

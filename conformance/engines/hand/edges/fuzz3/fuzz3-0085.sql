-- CALCULATETABLE(SUMMARIZECOLUMNS(StoreProfile[Format], Date[Month], m0), SAMEPERIODLASTYEAR(Date[Date])):
-- the dates a year back of every date, inside Date. StoreProfile and Store are one to one, both
-- directions: a format filters stores, and through them Sales; the blank format also holds a store
-- with no profile, and Store's blank row (Sales' unmatched store keys).
-- m0 = IF(ISBLANK(average quantity in the last month of ALL(Date[Month]), the dates kept), 0,
--        MAX(Unit Price) * 2 + COUNTROWS(Store) (Store's blank row not counted)); every (format,
-- month) pair with m0 not blank.
WITH pyd AS (
  SELECT DISTINCT ("Date" - INTERVAL 1 YEAR)::date AS dt FROM "Date"
  INTERSECT SELECT "Date" FROM "Date"
),
dd AS (SELECT d."Date" AS dt, d."Month" AS mo FROM "Date" d WHERE d."Date" IN (SELECT dt FROM pyd)),
stf AS (  -- each store row (with Store's blank row) and its format
  SELECT st."StoreKey" AS sk, sp."Format" AS fmt FROM Store st LEFT JOIN StoreProfile sp ON sp."StoreKey" = st."StoreKey"
  UNION ALL SELECT NULL, NULL
),
s AS (
  SELECT stf.fmt, dd.mo, f."Quantity" AS qty, f."Unit Price" AS price
  FROM Sales f JOIN dd ON dd.dt = f."Order Date"
  LEFT JOIN Store st ON st."StoreKey" = f."StoreKey"
  JOIN stf ON stf.sk IS NOT DISTINCT FROM st."StoreKey"
),
lastm AS (SELECT max("Month") AS mo FROM "Date"),
fmts AS (SELECT "Format" AS fmt FROM StoreProfile UNION SELECT NULL),
months AS (SELECT DISTINCT mo FROM dd),
x AS (
  SELECT f.fmt, m.mo,
    (SELECT avg(qty) FROM s WHERE s.fmt IS NOT DISTINCT FROM f.fmt AND s.mo = (SELECT mo FROM lastm)) AS aq,
    (SELECT max(price) FROM s WHERE s.fmt IS NOT DISTINCT FROM f.fmt AND s.mo = m.mo) AS mp,
    (SELECT nullif(count(sk), 0) FROM stf WHERE stf.fmt IS NOT DISTINCT FROM f.fmt) AS nst
  FROM fmts f CROSS JOIN months m
),
r AS (
  SELECT fmt, mo,
    CASE WHEN aq IS NULL THEN 0
         WHEN mp IS NULL AND nst IS NULL THEN NULL
         ELSE coalesce(mp, 0) * 2 + coalesce(nst, 0) END AS m0
  FROM x
)
SELECT fmt, mo, m0 FROM r WHERE m0 IS NOT NULL

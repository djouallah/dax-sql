-- CALCULATETABLE(SUMMARIZECOLUMNS(StoreProfile[Format], m0, m1), KEEPFILTERS(Country = "Côte d'Ivoire")):
-- the country filters Store, and through it StoreProfile (one to one, both directions) and Sales.
-- m0: [Sales YoY %] > 1 -> ROUND(DISTINCTCOUNT(Product[Product]), 1), else AVERAGE(Unit Price);
--   with no date filter, [Sales YoY %] is this year's amount against SAMEPERIODLASTYEAR's.
-- m1: the inner DATESBETWEEN replaces every Date filter: [Sales YTD] from Jan 1 2023 to 2023-07-26.
-- Formats whose m0 and m1 are both blank dropped.
WITH st AS (
  SELECT s."StoreKey" AS sk, sp."Format" AS fmt
  FROM Store s JOIN Country c ON c."CountryKey" = s."CountryKey"
  LEFT JOIN StoreProfile sp ON sp."StoreKey" = s."StoreKey"
  WHERE c."Country" = 'Côte d''Ivoire'
),
s AS (
  SELECT st.fmt, d."Date" AS dt, p."Product" AS product, f."Unit Price" AS price,
         f."Quantity" * f."Unit Price" AS amt
  FROM Sales f JOIN st ON st.sk = f."StoreKey"
  JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
),
py AS (SELECT DISTINCT ("Date" - INTERVAL 1 YEAR)::date AS dt FROM "Date"),
fm AS (SELECT DISTINCT fmt FROM st),
x AS (
  SELECT fm.fmt,
    (SELECT sum(amt) FROM s WHERE s.fmt IS NOT DISTINCT FROM fm.fmt) AS amt,
    (SELECT sum(amt) FROM s WHERE s.fmt IS NOT DISTINCT FROM fm.fmt AND s.dt IN (SELECT dt FROM py)) AS amt_py,
    (SELECT count(DISTINCT coalesce(product, '<blank>')) FROM s WHERE s.fmt IS NOT DISTINCT FROM fm.fmt) AS nprod,
    (SELECT avg(price) FROM s WHERE s.fmt IS NOT DISTINCT FROM fm.fmt) AS avgp,
    (SELECT sum(amt) FROM s WHERE s.fmt IS NOT DISTINCT FROM fm.fmt AND s.dt BETWEEN DATE '2023-01-01' AND DATE '2023-07-26') AS ytd
  FROM fm
),
r AS (
  SELECT fmt,
    CASE WHEN amt_py IS NOT NULL AND amt_py <> 0 AND (coalesce(amt, 0) - amt_py) / amt_py > 1 THEN nullif(nprod, 0)
         ELSE avgp END AS m0,
    ytd AS m1
  FROM x
)
SELECT fmt, m0, m1 FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

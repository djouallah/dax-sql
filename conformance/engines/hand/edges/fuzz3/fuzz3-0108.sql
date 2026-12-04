-- country x month (each with its blank row): 2 x the largest quantity (ADDCOLUMNS' row context, no
-- transition: all sales) + SWITCH: margin % over 10 ->
-- the margin of PARALLELPERIOD(-1 YEAR) of the month's dates (whole years shifted back); the distinct
-- colors (blank row not counted) under 10 -> the largest discount (all sales); else the largest target year to
-- date (DATESYTD from the transitioned context's last date)
WITH cs AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
ms AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
s AS (
  SELECT co.Country, d.Month, s."Order Date" AS od, s.Quantity, s.Discount,
         s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
),
t AS (
  SELECT co.Country, t."Date" AS td, t.Target
  FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
),
colors AS (SELECT COUNT(DISTINCT Color) + MAX(CASE WHEN Color IS NULL THEN 1 ELSE 0 END) AS n FROM Product),
x AS (
  SELECT c.Country, m.Month,
    (SELECT MAX(Quantity) FROM Sales) AS v,  -- no context transition: all sales
    (SELECT SUM(amt) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country AND s.Month IS NOT DISTINCT FROM m.Month) AS sa,
    (SELECT SUM(cost) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country AND s.Month IS NOT DISTINCT FROM m.Month) AS tc,
    (SELECT MAX(Discount) FROM Sales) AS disc,  -- no context transition
    -- PARALLELPERIOD -1 YEAR: the whole years before those of the month's dates
    (SELECT SUM(amt) - SUM(cost) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country
       AND year(s.od) IN (SELECT year("Date") - 1 FROM "Date" WHERE "Date" IS NOT NULL AND Month IS NOT DISTINCT FROM m.Month)) AS pp_margin,
    (SELECT MAX(Target) FROM t WHERE t.Country IS NOT DISTINCT FROM c.Country
       AND t.td <= (SELECT MAX("Date") FROM "Date" WHERE Month IS NOT DISTINCT FROM m.Month)
       AND year(t.td) = year((SELECT MAX("Date") FROM "Date" WHERE Month IS NOT DISTINCT FROM m.Month))) AS ytd_max
  FROM cs c, ms m
),
y AS (
  SELECT Country, Month, v,
    CASE WHEN COALESCE(CASE WHEN sa <> 0 THEN (sa - tc) / sa END, 0) > 10 THEN pp_margin
         WHEN (SELECT n FROM colors) < 10 THEN disc
         ELSE ytd_max END AS sw
  FROM x
)
SELECT Country, Month, CASE WHEN v IS NULL AND sw IS NULL THEN NULL ELSE COALESCE(v * 2, 0) + COALESCE(sw, 0) END AS m0
FROM y

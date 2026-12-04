-- stores opened from 2015-01-01 to 2020-12-31 (no open date: out): sales per Country, and the change
-- over the previous year's sales (no date filter: the Date table's dates a year back, i.e. its
-- first year), when that is not blank
WITH f AS (
  SELECT c.Country, d."Date" AS dt, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
  WHERE st.Opened >= DATE '2015-01-01' AND st.Opened < DATE '2021-01-01'
),
py AS (  -- the Date table's dates shifted back a year, kept when in the Date table
  SELECT DISTINCT d2."Date" FROM "Date" AS d JOIN "Date" AS d2 ON d2."Date" = (d."Date" - INTERVAL 1 YEAR)::DATE
),
m AS (
  SELECT Country, SUM(amt) AS cur, SUM(amt) FILTER (WHERE dt IN (SELECT "Date" FROM py)) AS prev
  FROM f GROUP BY Country
)
SELECT Country, cur,
  CASE WHEN prev IS NOT NULL AND prev <> 0 THEN (coalesce(cur, 0) - prev) / prev END AS yoy
FROM m WHERE cur IS NOT NULL OR prev IS NOT NULL
ORDER BY cur DESC NULLS LAST, Country COLLATE en_us NULLS FIRST

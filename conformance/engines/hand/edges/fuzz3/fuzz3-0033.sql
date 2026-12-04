-- m0: StoreProfile is not filtered by Date, so HASONEVALUE('StoreProfile'[Format]) is false: blank.
-- m1: per color, the product 'Naïve Notebook' (only its color's row is not blank, AVERAGEX skips
-- blanks), regions other than Americas (the blank row kept: sales of unmatched stores), YoY % of the
-- month (both years) against SAMEPERIODLASTYEAR (the month's dates a year back, in the Date table).
WITH s AS (
  SELECT s."Order Date" AS od, s.Quantity * s."Unit Price" AS amt, p.Color
  FROM Sales s
  JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
  WHERE p.Product = 'Naïve Notebook' AND r.Region IS DISTINCT FROM 'Americas'
), m AS (SELECT DISTINCT Month FROM "Date"),
colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
v AS (
  SELECT m.Month, col.Color,
    (SELECT sum(amt) FROM s JOIN "Date" d ON d."Date" = s.od WHERE d.Month = m.Month AND s.Color IS NOT DISTINCT FROM col.Color) AS cur,
    (SELECT sum(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM col.Color
       AND s.od IN (SELECT CAST(d."Date" - INTERVAL 1 YEAR AS DATE) FROM "Date" d WHERE d.Month = m.Month)
       AND s.od IN (SELECT "Date" FROM "Date")) AS py
  FROM m, colors col
), y AS (
  SELECT Month, avg(CASE WHEN py IS NOT NULL AND py <> 0 THEN (coalesce(cur, 0) - py) / py END) AS m1
  FROM v GROUP BY Month
)
SELECT Month, CAST(NULL AS DOUBLE) AS m0, m1 FROM y WHERE m1 IS NOT NULL

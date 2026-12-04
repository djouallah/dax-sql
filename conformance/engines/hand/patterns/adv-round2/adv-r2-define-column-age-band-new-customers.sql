-- Age band from the birth year (blank = 0: 55+); the Customer blank row's band is blank. By band
-- (the blank one too) and year: customers whose first order ever is in or after the year, the
-- year's customers, the share of the year's sales from Under 35 customers.
WITH cb AS (SELECT CustomerKey, CASE WHEN coalesce("Birth Year", 0) >= 1990 THEN 'Under 35'
                                     WHEN coalesce("Birth Year", 0) >= 1970 THEN '35-54' ELSE '55+' END AS band FROM Customer),
bands AS (SELECT DISTINCT band FROM cb UNION ALL SELECT NULL),
yrs AS (SELECT Year, min("Date") AS lo FROM "Date" GROUP BY ALL),
f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
s AS (SELECT cb.band, d.Year, sa.CustomerKey, sa.Quantity * sa."Net Price" AS amt
      FROM Sales sa JOIN cb USING (CustomerKey) JOIN "Date" d ON d."Date" = sa."Order Date"),
ys AS (SELECT Year, sum(amt) FILTER (WHERE band = 'Under 35') / NULLIF(sum(amt), 0) AS share FROM s GROUP BY ALL),
r AS (SELECT b.band, y.Year,
  (SELECT NULLIF(count(DISTINCT s.CustomerKey), 0) FROM s JOIN f USING (CustomerKey)
     WHERE s.band IS NOT DISTINCT FROM b.band AND s.Year = y.Year AND f.first >= y.lo) AS new,
  (SELECT NULLIF(count(DISTINCT s.CustomerKey), 0) FROM s WHERE s.band IS NOT DISTINCT FROM b.band AND s.Year = y.Year) AS cust,
  (SELECT share FROM ys WHERE ys.Year = y.Year) AS share
  FROM bands b CROSS JOIN yrs y)
SELECT * FROM r WHERE new IS NOT NULL OR cust IS NOT NULL OR share IS NOT NULL ORDER BY band NULLS FIRST, Year

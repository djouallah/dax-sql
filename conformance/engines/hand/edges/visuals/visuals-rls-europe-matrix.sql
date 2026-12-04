-- under the Europe role (Region = Europe, which filters Country, Store and their sales; sales of
-- no store are not seen): Sales Amount per Country by Year with totals both ways; the column
-- headers, then the body with each cell's column index (total column last)
WITH f AS (
  SELECT c.Country, d.Year, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  JOIN Store AS st ON st.StoreKey = s.StoreKey
  JOIN Country AS c ON c.CountryKey = st.CountryKey
  JOIN Region AS r ON r.RegionKey = c.RegionKey
  JOIN "Date" AS d ON d."Date" = s."Order Date"
  WHERE r.Region = 'Europe'
), core AS (
  SELECT Country, Year, grouping(Country) = 1 AS rt, grouping(Year) = 1 AS ct, SUM(amt) AS amount
  FROM f GROUP BY CUBE (Country, Year)
  HAVING SUM(amt) IS NOT NULL
)
SELECT Year, ct FROM core GROUP BY Year, ct ORDER BY ct, Year;
WITH f AS (
  SELECT c.Country, d.Year, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  JOIN Store AS st ON st.StoreKey = s.StoreKey
  JOIN Country AS c ON c.CountryKey = st.CountryKey
  JOIN Region AS r ON r.RegionKey = c.RegionKey
  JOIN "Date" AS d ON d."Date" = s."Order Date"
  WHERE r.Region = 'Europe'
), core AS (
  SELECT Country, Year, grouping(Country) = 1 AS rt, grouping(Year) = 1 AS ct, SUM(amt) AS amount
  FROM f GROUP BY CUBE (Country, Year)
  HAVING SUM(amt) IS NOT NULL
), sec AS (
  SELECT Year, ct, row_number() OVER (ORDER BY ct, Year) - 1 AS ix FROM (SELECT DISTINCT Year, ct FROM core)
)
SELECT c.Country, c.rt, c.amount, sec.ix
FROM core AS c JOIN sec ON sec.ct = c.ct AND sec.Year IS NOT DISTINCT FROM c.Year
ORDER BY c.rt DESC, lower(c.Country), sec.ix

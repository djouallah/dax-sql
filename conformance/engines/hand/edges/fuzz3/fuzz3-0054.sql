-- calculation group Adjust x Region (and its blank row: sales of unmatched store keys). Each item
-- applied to [Customers No Blank] under Store[Store] <> "New York 5th Ave" (the blank row kept) and
-- no date filter: Current, Shipped (no date filter: every sale) and Per Customer (not one of its
-- measures) as is; PY: SAMEPERIODLASTYEAR of every date (those a year back that exist); YTD: DATESYTD
-- of every date (the last date's year).
WITH s AS (
  SELECT r.Region, s.CustomerKey, s."Order Date" AS od
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey LEFT JOIN Region r ON r.RegionKey = c.RegionKey
  WHERE st.Store IS DISTINCT FROM 'New York 5th Ave'
),
py AS (SELECT CAST("Date" - INTERVAL 1 YEAR AS DATE) AS d FROM "Date" INTERSECT SELECT "Date" FROM "Date"),
ytd AS (SELECT "Date" AS d FROM "Date" WHERE year("Date") = (SELECT year(max("Date")) FROM "Date") AND "Date" <= (SELECT max("Date") FROM "Date")),
items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(Adjust)),
rg AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
v AS (
  SELECT i.Adjust, rg.Region,
    (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM s
     WHERE s.Region IS NOT DISTINCT FROM rg.Region
       AND CASE i.Adjust WHEN 'PY' THEN s.od IN (SELECT d FROM py)
                         WHEN 'YTD' THEN s.od IN (SELECT d FROM ytd) ELSE true END) AS m0
  FROM items i, rg
)
SELECT * FROM v WHERE m0 IS NOT NULL

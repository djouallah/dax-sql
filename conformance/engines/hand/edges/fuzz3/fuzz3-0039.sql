-- INDEX(1, ALL('Country'[Country]), ORDERBY ASC) is the Country table's blank row (blank sorts first):
-- the sales of store keys matching no store. The FILTER's predicate has no context transition, so it
-- is the same for each year (years and the Date table's blank row): DISTINCTCOUNT of the one blank
-- country, MIN of those sales' discounts.
WITH s AS (
  SELECT s.Discount FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  WHERE c.Country IS NULL
), p AS (SELECT 1 * 2 + (SELECT min(Discount) FROM s) > 100 AS ok),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL)
SELECT nullif(count(*), 0) FROM y, p WHERE p.ok

-- ROW(IF(HASONEVALUE(Year), MAX(Unit Price)), TOTALYTD(RANKX(ALL(Country), [Customers No Blank])),
-- ROUND(LEN(LEFT(UPPER(CONCATENATEX(VALUES(Weekend), Weekend, "|", Weekend, ASC)), 4)), 2))
-- m0: Year's values (and the Date blank row) are more than one: blank.
-- m1: in the last year of the calendar, the rank of all non-blank customers among each country's
--     (blank: sales of no known store or country): 1 + the countries above it.
-- m2: the Weekend values (FALSE, TRUE and the blank row's "") joined.
WITH yrs AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
ytd AS (SELECT "Date" FROM "Date" WHERE Year = (SELECT year(MAX("Date")) FROM "Date")),
s AS (
  SELECT co.Country, x.CustomerKey FROM Sales x
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  WHERE x."Order Date" IN (SELECT "Date" FROM ytd)
),
tot AS (SELECT COUNT(DISTINCT CustomerKey) AS n FROM s),
per AS (
  SELECT c.Country, (SELECT COUNT(DISTINCT CustomerKey) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country) AS n
  FROM (SELECT DISTINCT Country FROM Country UNION SELECT NULL) c
),
wk AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL)
SELECT
  CASE WHEN (SELECT COUNT(*) FROM yrs) = 1 THEN (SELECT MAX("Unit Price") FROM Sales) END AS m0,
  CASE WHEN (SELECT n FROM tot) > 0 THEN 1 + (SELECT COUNT(*) FROM per WHERE per.n > (SELECT n FROM tot)) END AS m1,
  round(length(left(upper((SELECT string_agg(CASE WHEN Weekend THEN 'TRUE' WHEN NOT Weekend THEN 'FALSE' ELSE '' END, '|' ORDER BY Weekend NULLS FIRST) FROM wk)), 4)), 2) AS m2

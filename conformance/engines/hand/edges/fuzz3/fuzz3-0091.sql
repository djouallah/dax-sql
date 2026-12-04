-- ROW(m0, m1), no filter.
-- m0 = CALCULATE(RANKX(ALL(Product[Color]), [Total Quantity]) * 2 + [Shipped Amount] * 2 + [Margin],
--   INDEX(1, ALL(Country[Country]), ORDERBY(Country, ASC))): the first country, the blank one
--   (Country's blank row: Store's blank row, Sales' unmatched store keys). RANKX: 1 + the colors
--   whose quantity (in that country) is above the country's total; [Shipped Amount] with no date
--   filter is the sales amount.
-- m1 = SWITCH(TRUE(), [Sales Amount] > 1000, SUMX(SUMMARIZE(Sales, Customer[City]),
--   COUNTROWS(FILTER(VALUES(Country[Country]), [Sales YoY %] > 0))), ...): the measure turns both
--   row contexts (city, country) into filters; VALUES(Country) unfiltered, with its blank row.
--   [Sales YoY %]: amount on every date vs SAMEPERIODLASTYEAR (the dates a year back inside Date).
--   The SWITCH's other branches (a total of 1000 or less) are not written: blank there.
WITH geo AS (
  SELECT s."StoreKey" AS sk, c."Country" AS country
  FROM Store s JOIN Country c ON c."CountryKey" = s."CountryKey"
),
s AS (
  SELECT geo.country, p."Color" AS color, cu."City" AS city, f."Quantity" AS qty,
         f."Quantity" * f."Unit Price" AS amt, f."Quantity" * f."Unit Cost" AS cost, f."Order Date" AS dt
  FROM Sales f
  LEFT JOIN geo ON geo.sk = f."StoreKey"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN Customer cu ON cu."CustomerKey" = f."CustomerKey"
),
c1 AS (SELECT country FROM (SELECT "Country" AS country FROM Country UNION SELECT NULL) ORDER BY country ASC NULLS FIRST LIMIT 1),
sc AS (SELECT s.* FROM s WHERE s.country IS NOT DISTINCT FROM (SELECT country FROM c1)),
colq AS (
  SELECT c.color, (SELECT sum(qty) FROM sc WHERE sc.color IS NOT DISTINCT FROM c.color) AS q
  FROM (SELECT "Color" AS color FROM Product UNION SELECT NULL) c
),
m0 AS (
  SELECT 1 + (SELECT count(*) FROM colq WHERE coalesce(colq.q, 0) > coalesce(t.q, 0)) AS rk, t.amt, t.cost
  FROM (SELECT sum(qty) AS q, sum(amt) AS amt, sum(cost) AS cost FROM sc) t
),
py AS (SELECT DISTINCT ("Date" - INTERVAL 1 YEAR)::date AS dt FROM "Date"),
pyd AS (SELECT dt FROM py WHERE dt IN (SELECT "Date" FROM "Date")),
cc AS (
  SELECT city, country, sum(amt) AS cur, sum(amt) FILTER (WHERE dt IN (SELECT dt FROM pyd)) AS prev
  FROM s GROUP BY ALL
),
a AS (
  SELECT count(*) AS n FROM cc
  WHERE prev IS NOT NULL AND prev <> 0 AND (coalesce(cur, 0) - prev) / prev > 0
)
SELECT
  m0.rk * 2 + coalesce(m0.amt, 0) * 2 + (coalesce(m0.amt, 0) - coalesce(m0.cost, 0)) AS m0,
  CASE WHEN (SELECT sum(amt) FROM s) > 1000 THEN nullif((SELECT n FROM a), 0) END AS m1
FROM m0

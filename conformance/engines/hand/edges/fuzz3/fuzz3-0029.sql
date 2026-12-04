-- TOPN(1, ADDCOLUMNS(VALUES('Customer'[City]), IF(ISBLANK(SUM(Target)), 0, [Lines]) *
-- IF(ISBLANK([Sales PY]), 0, [Sales YTD])), m0 DESC, City ASC). SUM(Target) has no context
-- transition: all targets. Per city (blank: customers with no city and sales of no known customer):
-- Lines all its sales; Sales PY its sales a year before the calendar's dates (its first year);
-- Sales YTD its sales in the calendar's last year.
WITH ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
s AS (
  SELECT c.City, d.Year, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
ly AS (SELECT year(MAX("Date")) AS y FROM "Date"),
b AS (
  SELECT ci.City,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.City IS NOT DISTINCT FROM ci.City) AS lines,
    (SELECT SUM(amt) FROM s WHERE s.City IS NOT DISTINCT FROM ci.City AND s.Year + 1 IN (SELECT Year FROM "Date")) AS py,
    (SELECT SUM(amt) FROM s WHERE s.City IS NOT DISTINCT FROM ci.City AND s.Year = (SELECT y FROM ly)) AS ytd
  FROM ci
),
m AS (
  SELECT City,
    CASE WHEN (SELECT SUM(Target) FROM Target) IS NULL THEN 0 ELSE lines END
      * CASE WHEN py IS NULL THEN 0 ELSE ytd END AS m0
  FROM b
)
SELECT City, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, City ASC NULLS FIRST) AS r FROM m) WHERE r <= 1

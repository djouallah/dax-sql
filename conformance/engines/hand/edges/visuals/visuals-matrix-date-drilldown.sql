-- the YTD calculation item: Sales Amount from 1 January of the year of the last date in scope to
-- that date. Rows Year > Quarter > Month (Month Name, Month), with subtotals per quarter, per year
-- and a grand total (its last date the Date table's last: the whole of that year)
WITH cells AS (
  SELECT Year, Quarter, "Month Name", Month, false AS t0, false AS t1, false AS t2, max("Date") AS last
  FROM "Date" GROUP BY Year, Quarter, "Month Name", Month
  UNION ALL
  SELECT Year, Quarter, NULL, NULL, false, false, true, max("Date") FROM "Date" GROUP BY Year, Quarter
  UNION ALL
  SELECT Year, NULL, NULL, NULL, false, true, true, max("Date") FROM "Date" GROUP BY Year
  UNION ALL
  SELECT NULL, NULL, NULL, NULL, true, true, true, max("Date") FROM "Date"
), v AS (
  SELECT c.*, (
    SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s
    WHERE s."Order Date" BETWEEN make_date(year(c.last), 1, 1) AND c.last
      AND s."Order Date" IN (SELECT "Date" FROM "Date")
  ) AS amount
  FROM cells AS c
)
SELECT Year, Quarter, "Month Name", Month, t0, t1, t2, amount FROM v
WHERE amount IS NOT NULL
ORDER BY t0 DESC, Year, t1 DESC, Quarter, t2 DESC, Month, "Month Name"

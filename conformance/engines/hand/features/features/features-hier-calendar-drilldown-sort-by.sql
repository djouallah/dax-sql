-- Year > Quarter (Quarter Name, Quarter) > Month (Month Name, Month Number) with subtotals; Sales YTD
-- of a cell: the sales from 1 January of the year of the cell's last date to that date
WITH cells AS (
  SELECT Year, "Quarter Name", Quarter, "Month Name", "Month Number", false AS t0, false AS t1, false AS t2, max("Date") AS last
  FROM "Date" GROUP BY Year, "Quarter Name", Quarter, "Month Name", "Month Number"
  UNION ALL
  SELECT Year, "Quarter Name", Quarter, NULL, NULL, false, false, true, max("Date") FROM "Date" GROUP BY Year, "Quarter Name", Quarter
  UNION ALL
  SELECT Year, NULL, NULL, NULL, NULL, false, true, true, max("Date") FROM "Date" GROUP BY Year
  UNION ALL
  SELECT NULL, NULL, NULL, NULL, NULL, true, true, true, max("Date") FROM "Date"
), v AS (
  SELECT c.*,
    (SELECT SUM(s.Amount) FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Date"
     WHERE (c.Year IS NULL OR d.Year = c.Year)
       AND (c.Quarter IS NULL OR d.Quarter = c.Quarter)
       AND (c."Month Number" IS NULL OR d."Month Number" = c."Month Number")) AS amount,
    (SELECT SUM(s.Amount) FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Date"
     WHERE d."Date" BETWEEN make_date(year(c.last), 1, 1) AND c.last) AS ytd
  FROM cells AS c
)
SELECT Year, "Quarter Name", Quarter, "Month Name", "Month Number", t0, t1, t2, amount, ytd
FROM v WHERE amount IS NOT NULL OR ytd IS NOT NULL
ORDER BY t0 DESC, Year, t1 DESC, Quarter, lower("Quarter Name"), t2 DESC, "Month Number", lower("Month Name")

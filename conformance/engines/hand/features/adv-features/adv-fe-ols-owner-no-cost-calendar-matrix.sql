-- Owner No Cost: the stores whose owner is '*' (the signed-in user owns none); by quarter name,
-- YTD to the quarter's last date and Sales Short formatted (a blank value formats as empty text)
WITH st AS (SELECT StoreKey FROM Store WHERE "Owner UPN" = '*'),
d AS (SELECT "Date", "Year", "Quarter Name" FROM "Date" UNION ALL SELECT NULL, NULL, NULL),
s AS (SELECT d.*, x.amt FROM d LEFT JOIN (SELECT "Date", SUM(Amount)::DOUBLE AS amt FROM Sales JOIN st USING (StoreKey) GROUP BY ALL) x USING ("Date")),
q AS (SELECT "Quarter Name", SUM(amt) AS v, MAX("Date") AS maxd FROM s GROUP BY ALL)
SELECT "Quarter Name", v AS sales,
  (SELECT SUM(amt) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = q.maxd) AND s."Date" <= q.maxd) AS ytd,
  CASE WHEN v IS NULL THEN ''
       WHEN v >= 1000000 THEN format('{:,.1f}', round(v / 1000000, 1)) || 'M'
       WHEN v >= 1000 THEN format('{:,.1f}', round(v / 1000, 1)) || 'K'
       ELSE format('{:,.0f}', round(v)) END AS short
FROM q
ORDER BY "Quarter Name" IS NOT NULL, lower("Quarter Name")

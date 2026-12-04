-- Year > Quarter with subtotals: stock at the closing month end, at the day before the quarter opens, at the
-- fiscal year end (6/30), on the last date, and the average month-end stock.
WITH per AS (
  SELECT Year, Quarter, grouping(Year) = 1 AS t0, grouping(Quarter) = 1 AS t1, min("Date") AS mind, max("Date") AS maxd
  FROM "Date" GROUP BY ROLLUP (Year, Quarter)),
inv AS (SELECT "Date" AS d, sum("On Hand") AS q FROM Inventory GROUP BY 1),
-- a date counts only if the Date table holds it; a period's end is the last date the Date table holds in it
bal AS (SELECT dd."Date" AS d, (SELECT q FROM inv WHERE inv.d = dd."Date") AS q FROM "Date" dd),
g AS (SELECT per.*,
  (SELECT q FROM bal WHERE bal.d = (SELECT max(x."Date") FROM "Date" x WHERE x."Date" <= last_day(per.maxd))) AS cm,
  (SELECT q FROM bal WHERE bal.d = date_trunc('quarter', per.mind)::DATE - 1) AS oq,
  (SELECT q FROM bal WHERE bal.d = (SELECT max(x."Date") FROM "Date" x WHERE x."Date" > per.maxd - INTERVAL 1 YEAR
      AND x."Date" <= make_date(CASE WHEN month(per.maxd) > 6 THEN year(per.maxd) + 1 ELSE year(per.maxd) END, 6, 30))) AS cfy,
  (SELECT q FROM bal WHERE bal.d = per.maxd) AS ld,
  (SELECT avg(x.q) FROM (SELECT (SELECT q FROM bal WHERE bal.d = max(dd."Date")) AS q FROM "Date" dd
     WHERE dd."Date" BETWEEN per.mind AND per.maxd GROUP BY dd.YearMonth) x) AS ame
  FROM per)
SELECT Year, Quarter, t0, t1, cm, oq, cfy, ld, ame FROM g
WHERE cm IS NOT NULL OR oq IS NOT NULL OR cfy IS NOT NULL OR ld IS NOT NULL OR ame IS NOT NULL
ORDER BY t0 DESC, Year, t1 DESC, Quarter

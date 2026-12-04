-- Month 202412 drilled Year > Quarter > Month > Date with subtotals. The Gregorian calendar's MTD
-- and YTD replace the month filter: from the start of the month (year) of the node's last date to it.
WITH d AS (SELECT * FROM "Date" WHERE Month = 202412),
nodes AS (
  SELECT Year, "Quarter Name" AS qn, Quarter AS q, "Month Name" AS mn, "Month Number" AS mnum, Date AS dt, false AS ty, false AS tq, false AS tm, false AS td, Date AS first_, Date AS last FROM d
  UNION ALL SELECT Year, "Quarter Name", Quarter, "Month Name", "Month Number", NULL, false, false, false, true, min(Date), max(Date) FROM d GROUP BY ALL
  UNION ALL SELECT Year, "Quarter Name", Quarter, NULL, NULL, NULL, false, false, true, true, min(Date), max(Date) FROM d GROUP BY ALL
  UNION ALL SELECT Year, NULL, NULL, NULL, NULL, NULL, false, true, true, true, min(Date), max(Date) FROM d GROUP BY ALL
  UNION ALL SELECT NULL, NULL, NULL, NULL, NULL, NULL, true, true, true, true, min(Date), max(Date) FROM d
),
r AS (
  SELECT n.*,
    (SELECT SUM(Amount) FROM Sales AS s WHERE s.Date BETWEEN n.first_ AND n.last) AS amt,
    (SELECT SUM(Amount) FROM Sales AS s WHERE s.Date BETWEEN date_trunc('month', n.last) AND n.last) AS mtd,
    (SELECT SUM(Amount) FROM Sales AS s WHERE s.Date BETWEEN date_trunc('year', n.last) AND n.last) AS ytd
  FROM nodes AS n
)
SELECT Year, qn, q, mn, mnum, dt, ty, tq, tm, td, amt, mtd, ytd FROM r
WHERE amt IS NOT NULL OR mtd IS NOT NULL OR ytd IS NOT NULL
ORDER BY ty DESC, Year, tq DESC, q, tm DESC, mnum, td DESC, dt

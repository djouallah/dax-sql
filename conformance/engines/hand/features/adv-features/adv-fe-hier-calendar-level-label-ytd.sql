-- Quarters 20244 and 20251 by Year > Quarter > Month with subtotals; the level label is never
-- blank, so every node of the Date table under the filter is there. YTD and QTD by the Gregorian
-- calendar: from the start of the year (quarter) of the node's last date to it.
WITH d AS (SELECT * FROM "Date" WHERE Quarter IN (20244, 20251)),
nodes AS (
  SELECT Year, "Quarter Name" AS qn, Quarter AS q, "Month Name" AS mn, "Month Number" AS mnum, false AS ty, false AS tq, false AS tm, 'Month' AS lvl, min(Date) AS first_, max(Date) AS last FROM d GROUP BY ALL
  UNION ALL SELECT Year, "Quarter Name", Quarter, NULL, NULL, false, false, true, 'Quarter', min(Date), max(Date) FROM d GROUP BY ALL
  UNION ALL SELECT Year, NULL, NULL, NULL, NULL, false, true, true, 'Year', min(Date), max(Date) FROM d GROUP BY ALL
  UNION ALL SELECT NULL, NULL, NULL, NULL, NULL, true, true, true, 'Total', min(Date), max(Date) FROM d
)
SELECT n.Year, n.qn, n.q, n.mn, n.mnum, n.ty, n.tq, n.tm, n.lvl,
  (SELECT SUM(Amount) FROM Sales AS s JOIN d ON d.Date = s.Date WHERE (n.ty OR d.Year = n.Year) AND (n.tq OR d.Quarter = n.q) AND (n.tm OR d."Month Number" = n.mnum)) AS amt,
  (SELECT SUM(Amount) FROM Sales AS s WHERE s.Date BETWEEN date_trunc('year', n.last) AND n.last) AS ytd,
  (SELECT SUM(Amount) FROM Sales AS s WHERE s.Date BETWEEN date_trunc('quarter', n.last) AND n.last) AS qtd
FROM nodes AS n
ORDER BY n.ty DESC, n.Year, n.tq DESC, n.q, n.tm DESC, n.mnum

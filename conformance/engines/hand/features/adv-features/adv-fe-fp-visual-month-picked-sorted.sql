-- by Month Name and Month Number (both years together) and in total; YTD by the Gregorian calendar:
-- the year of the context's last date, from its start to that date
WITH r AS (
  SELECT d."Month Name" AS mn, d."Month Number" AS mnum, false AS tot, max(d.Date) AS last FROM "Date" AS d GROUP BY ALL
  UNION ALL SELECT NULL, NULL, true, max(Date) FROM "Date"
)
SELECT r.mn, r.mnum, r.tot,
  (SELECT SUM(s.Amount) FROM Sales AS s JOIN "Date" AS d ON d.Date = s.Date WHERE r.tot OR (d."Month Name" = r.mn AND d."Month Number" = r.mnum)) AS amt,
  (SELECT SUM(s.Amount) FROM Sales AS s WHERE year(s.Date) = year(r.last) AND s.Date <= r.last) AS ytd
FROM r WHERE amt IS NOT NULL OR ytd IS NOT NULL
ORDER BY r.tot DESC, r.mnum, lower(r.mn)

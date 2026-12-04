-- Quantity picked: Metric is Total Quantity; TOTALYTD by the Gregorian calendar: the year of the
-- month, from its start to the month's last date
WITH m AS (
  SELECT d.Month, d.Year, SUM(s.Quantity) AS qty
  FROM "Date" AS d LEFT JOIN Sales AS s ON s.Date = d.Date GROUP BY d.Month, d.Year
)
SELECT Month, qty, SUM(qty) OVER (PARTITION BY Year ORDER BY Month) AS ytd
FROM m QUALIFY qty IS NOT NULL OR ytd IS NOT NULL ORDER BY Month

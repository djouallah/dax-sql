-- Sales Short formatted by month (the blank row of Date too: FORMAT of a blank is an empty text),
-- and Short YTD, a query measure with no format string: the general number, its format string blank.
WITH m AS (
  SELECT d.Month, d.Year, SUM(s.Amount) AS amt FROM "Date" AS d LEFT JOIN Sales AS s ON s.Date = d.Date GROUP BY ALL
), y AS (
  SELECT Month, amt, SUM(amt) OVER (PARTITION BY Year ORDER BY Month) AS ytd FROM m
  UNION ALL SELECT NULL, NULL, NULL
)
SELECT Month,
  CASE WHEN amt IS NULL THEN '' WHEN amt >= 1000000 THEN format('{:,.1f}', round(amt / 1000000, 1)) || 'M' WHEN amt >= 1000 THEN format('{:,.1f}', round(amt / 1000, 1)) || 'K' ELSE format('{:,.0f}', round(amt, 0)) END AS formatted,
  CASE WHEN ytd IS NULL THEN '' WHEN ytd = trunc(ytd) THEN CAST(CAST(ytd AS BIGINT) AS VARCHAR) ELSE CAST(CAST(ytd AS DOUBLE) AS VARCHAR) END AS ytd_formatted,
  NULL AS ytd_format
FROM y ORDER BY Month NULLS FIRST

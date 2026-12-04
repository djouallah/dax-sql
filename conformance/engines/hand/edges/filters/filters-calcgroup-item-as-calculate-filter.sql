-- 2024 by 'Date'[Year Month]: sales; the PY item and the Sales PY measure (the same month a year
-- before); the YTD item and the Sales YTD measure (from January to the month's end); PY on Sales YTD
-- (the year before, from January to that month's end); PY on Lines
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024),
f AS (
  SELECT dd.Year, dd.Month, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN "Date" AS dd ON dd."Date" = s."Order Date"
),
g AS (SELECT DISTINCT "Year Month", Year, Month FROM d),
m AS (
  SELECT g."Year Month" AS ym,
    (SELECT SUM(amt) FROM f WHERE f.Year = g.Year AND f.Month = g.Month) AS sales,
    (SELECT SUM(amt) FROM f WHERE f.Year = g.Year - 1 AND f.Month = g.Month) AS py,
    (SELECT SUM(amt) FROM f WHERE f.Year = g.Year AND f.Month <= g.Month) AS ytd,
    (SELECT SUM(amt) FROM f WHERE f.Year = g.Year - 1 AND f.Month <= g.Month) AS py_ytd,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE f.Year = g.Year - 1 AND f.Month = g.Month) AS py_lines
  FROM g
)
SELECT ym, sales, py, py, ytd, ytd, py_ytd, py_lines FROM m
WHERE sales IS NOT NULL OR py IS NOT NULL OR ytd IS NOT NULL OR py_ytd IS NOT NULL OR py_lines IS NOT NULL
ORDER BY ym COLLATE en_us

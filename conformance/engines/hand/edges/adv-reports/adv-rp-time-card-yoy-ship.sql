-- Year = 2024: sales ordered in 2024, in 2023 (PY), YoY % (blank when PY is blank), YTD (2024 up
-- to its last date), sales shipped in 2024, lines ordered in 2024 with no ship date
WITH f AS (
  SELECT s.Quantity * s."Unit Price" AS amt, od.Year AS oy, sd.Year AS sy, s."Ship Date" IS NULL AS unshipped
  FROM Sales AS s
  LEFT JOIN "Date" AS od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" AS sd ON sd."Date" = s."Ship Date"
), a AS (
  SELECT SUM(amt) FILTER (WHERE oy = 2024) AS cur, SUM(amt) FILTER (WHERE oy = 2023) AS py,
    SUM(amt) FILTER (WHERE sy = 2024) AS shipped,
    nullif(COUNT(*) FILTER (WHERE oy = 2024 AND unshipped), 0) AS unl
  FROM f
)
SELECT cur, py,
  CASE WHEN py IS NULL OR py = 0 THEN NULL ELSE (coalesce(cur, 0) - py) / py END,
  cur, shipped, unl
FROM a
WHERE cur IS NOT NULL OR py IS NOT NULL OR shipped IS NOT NULL OR unl IS NOT NULL

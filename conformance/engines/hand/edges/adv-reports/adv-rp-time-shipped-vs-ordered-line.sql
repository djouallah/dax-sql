-- per Year Month: sales by order date, sales by ship date (a ship date the Date table lacks, or no
-- ship date, falls on the Date table's blank row), lines with no ship date (by order date)
WITH f AS (
  SELECT od."Year Month" AS ym, s.Quantity * s."Unit Price" AS amt, NULL::DOUBLE AS shipped,
    CASE WHEN s."Ship Date" IS NULL THEN 1 END AS unl
  FROM Sales AS s LEFT JOIN "Date" AS od ON od."Date" = s."Order Date"
  UNION ALL
  SELECT sd."Year Month", NULL, s.Quantity * s."Unit Price", NULL
  FROM Sales AS s LEFT JOIN "Date" AS sd ON sd."Date" = s."Ship Date"
), g AS (
  SELECT ym, SUM(amt) AS amt, SUM(shipped) AS shipped, nullif(SUM(unl), 0) AS unl FROM f GROUP BY ym
)
SELECT * FROM g
WHERE amt IS NOT NULL OR shipped IS NOT NULL OR unl IS NOT NULL
ORDER BY lower(ym) NULLS FIRST

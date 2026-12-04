-- per 'Date'[Year] (with Date's blank row: sales whose ship date is blank or outside Date reach it
-- under USERELATIONSHIP): Shipped makes every measure follow the ship date
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
s AS (
  SELECT d.Year, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Ship Date"
),
m AS (
  SELECT y.Year,
    CASE WHEN y.Year IS NOT NULL THEN (SELECT SUM(amt) FROM s WHERE s.Year = y.Year) END AS ytd,
    (SELECT SUM(amt) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year) AS shipped,
    (SELECT SUM(amt) FROM s WHERE s.Year = y.Year - 1) AS py
  FROM y
)
SELECT * FROM m WHERE ytd IS NOT NULL OR shipped IS NOT NULL OR py IS NOT NULL
ORDER BY Year NULLS FIRST

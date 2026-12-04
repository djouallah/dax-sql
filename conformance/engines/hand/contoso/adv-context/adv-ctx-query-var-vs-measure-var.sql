-- Per year (with Date's blank row): the query variable's colors (sales over 1000 in all years)
-- against the colors over 1000 in the year.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION SELECT NULL),
s AS (SELECT p.Color, d."Year", s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
big AS (SELECT Color FROM s GROUP BY Color HAVING SUM(Amount) > 1000),
yc AS (SELECT "Year", Color, SUM(Amount) AS a FROM s GROUP BY ALL),
m AS (
  SELECT y."Year",
    (SELECT NULLIF(COUNT(*), 0) FROM big) AS qc,
    (SELECT SUM(Amount) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year" AND s.Color IN (SELECT Color FROM big)) AS qs,
    (SELECT NULLIF(COUNT(*), 0) FROM yc WHERE yc."Year" IS NOT DISTINCT FROM y."Year" AND a > 1000) AS mc,
    (SELECT SUM(a) FROM yc WHERE yc."Year" IS NOT DISTINCT FROM y."Year" AND a > 1000) AS ms
  FROM y)
SELECT * FROM m WHERE COALESCE(qc, qs, mc, ms) IS NOT NULL ORDER BY "Year" NULLS FIRST

WITH ym AS (SELECT DISTINCT "Year" AS y, "Month" AS m FROM "Date"),
a AS (SELECT d."Year" AS y, d."Month" AS m, sum(s.Amount) AS s FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY 1, 2),
v AS (SELECT ym.y, ym.m, a.s, sum(a.s) OVER (PARTITION BY ym.y ORDER BY ym.m ROWS UNBOUNDED PRECEDING) AS ytd
  FROM ym LEFT JOIN a ON a.y = ym.y AND a.m = ym.m)
SELECT y, m, s, ytd, ytd FROM v WHERE s IS NOT NULL OR ytd IS NOT NULL ORDER BY y, m

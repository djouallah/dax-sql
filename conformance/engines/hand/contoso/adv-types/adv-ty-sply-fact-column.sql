-- SAMEPERIODLASTYEAR over Sales[OrderDate]: the visible order dates (year 2024 through the Date relationship) run
-- without a gap among the column's values, so the result is the column's values (all of them, not only the
-- visible) from the first one a year back to the last one a year back (to its month's end when it ends a month)
WITH c AS (SELECT DISTINCT CAST(OrderDate AS DATE) AS d FROM Sales),
s AS (SELECT DISTINCT CAST(s.OrderDate AS DATE) AS d FROM Sales s JOIN "Date" dd ON s.OrderDate = dd."Date" WHERE dd."Year" = 2024),
b AS (SELECT min(d) AS lo, max(d) AS hi FROM s),
contiguous AS (SELECT (SELECT count(*) FROM c, b WHERE c.d BETWEEN lo AND hi) = (SELECT count(*) FROM s) AS yes),
r AS (
  SELECT c.d FROM c, b, contiguous
  WHERE yes AND c.d BETWEEN CAST(lo - INTERVAL 1 YEAR AS DATE)
                        AND CASE WHEN hi = last_day(hi) THEN last_day(CAST(hi - INTERVAL 1 YEAR AS DATE)) ELSE CAST(hi - INTERVAL 1 YEAR AS DATE) END
  UNION
  SELECT c.d FROM c JOIN s ON c.d = CAST(s.d - INTERVAL 1 YEAR AS DATE), contiguous WHERE NOT yes)
SELECT nullif(count(*), 0), string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM r

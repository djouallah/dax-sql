-- SAMEPERIODLASTYEAR of separate days (not a run of the date table): each day a year back (29 February to the 28th),
-- the ones the date table has; Sales PY: Sales Amount over those days
WITH c AS (SELECT DISTINCT CAST("Date" AS DATE) AS d FROM "Date"),
s AS (SELECT d FROM c WHERE d IN (DATE '2024-01-10', DATE '2024-02-29', DATE '2024-03-31')),
b AS (SELECT min(d) AS lo, max(d) AS hi FROM s),
contiguous AS (SELECT (SELECT count(*) FROM c, b WHERE c.d BETWEEN lo AND hi) = (SELECT count(*) FROM s) AS yes),
r AS (
  SELECT c.d FROM c, b, contiguous
  WHERE yes AND c.d BETWEEN CAST(lo - INTERVAL 1 YEAR AS DATE)
                        AND CASE WHEN hi = last_day(hi) THEN last_day(CAST(hi - INTERVAL 1 YEAR AS DATE)) ELSE CAST(hi - INTERVAL 1 YEAR AS DATE) END
  UNION
  SELECT c.d FROM c JOIN s ON c.d = CAST(s.d - INTERVAL 1 YEAR AS DATE), contiguous WHERE NOT yes)
SELECT nullif(count(*), 0), string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d),
       (SELECT sum(Amount) FROM Sales WHERE CAST(OrderDate AS DATE) IN (SELECT d FROM r))
FROM r

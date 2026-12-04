-- 2024, by item name and ordinal: Current, PY (SAMEPERIODLASTYEAR), YOY = Current - PY.
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024),
     py AS (SELECT DISTINCT CAST(s.Date - INTERVAL 1 YEAR AS DATE) AS Date FROM sel s
            WHERE CAST(s.Date - INTERVAL 1 YEAR AS DATE) IN (SELECT Date FROM "Date")),
     m AS (SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel)) AS c,
                  (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM py)) AS p),
     o(item, ord, v) AS (SELECT 'Current', 0, c FROM m UNION ALL SELECT 'PY', 2, p FROM m
                         UNION ALL SELECT 'YOY', 3, CASE WHEN c IS NULL AND p IS NULL THEN NULL ELSE coalesce(c, 0) - coalesce(p, 0) END FROM m)
SELECT item, ord, v FROM o WHERE v IS NOT NULL

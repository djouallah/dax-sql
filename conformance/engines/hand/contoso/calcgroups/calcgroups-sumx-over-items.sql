-- 2024: Current + YTD + PY + YOY (Current - PY).
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024),
     ytd AS (SELECT Date FROM "Date" WHERE Date BETWEEN make_date(year((SELECT max(Date) FROM sel)), 1, 1) AND (SELECT max(Date) FROM sel)),
     py AS (SELECT DISTINCT CAST(s.Date - INTERVAL 1 YEAR AS DATE) AS Date FROM sel s
            WHERE CAST(s.Date - INTERVAL 1 YEAR AS DATE) IN (SELECT Date FROM "Date")),
     m AS (SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel)) AS c,
                  (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)) AS y,
                  (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM py)) AS p),
     v(x) AS (SELECT c FROM m UNION ALL SELECT y FROM m UNION ALL SELECT p FROM m
              UNION ALL SELECT CASE WHEN c IS NULL AND p IS NULL THEN NULL ELSE coalesce(c, 0) - coalesce(p, 0) END FROM m)
SELECT sum(x) FROM v

-- Within 2024: Time Calc items (Current, YTD, PY, YOY, Tenfold) wrapped by Scale (x2, plus1).
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024),
     ytd AS (SELECT Date FROM "Date" WHERE Date BETWEEN make_date(year((SELECT max(Date) FROM sel)), 1, 1) AND (SELECT max(Date) FROM sel)),
     py AS (SELECT DISTINCT CAST(Date - INTERVAL 1 YEAR AS DATE) AS Date FROM sel),
     m AS (SELECT
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel)) AS qc,
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)) AS qy,
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM py)) AS qp,
       (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel)) AS sc),
     tc(tc, v) AS (SELECT 'Current', qc FROM m UNION ALL SELECT 'YTD', qy FROM m UNION ALL SELECT 'PY', qp FROM m
                   UNION ALL SELECT 'YOY', coalesce(qc, 0) - coalesce(qp, 0) FROM m UNION ALL SELECT 'Tenfold', sc * 10 FROM m),
     sc(sc) AS (VALUES ('x2'), ('plus1'))
SELECT tc.tc, sc.sc, CASE sc.sc WHEN 'x2' THEN tc.v * 2 ELSE coalesce(tc.v, 0) + 1 END
FROM tc, sc
ORDER BY 1, 2

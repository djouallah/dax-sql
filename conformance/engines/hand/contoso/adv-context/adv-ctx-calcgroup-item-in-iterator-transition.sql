-- Dates of February 2024; YTD from its year's start to its last date; PY the same dates a year back;
-- YOY = current - PY.
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024 AND Month = 2),
     ytd AS (SELECT Date FROM "Date" WHERE Date BETWEEN make_date(year((SELECT max(Date) FROM sel)), 1, 1) AND (SELECT max(Date) FROM sel)),
     py AS (SELECT DISTINCT CAST(Date - INTERVAL 1 YEAR AS DATE) AS Date FROM sel),
     m AS (SELECT
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel)) AS qc,
       (SELECT count(*) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel)) AS oc,
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)) AS qy,
       (SELECT count(*) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)) AS oy,
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM py)) AS qp,
       (SELECT count(*) FROM Sales WHERE OrderDate IN (SELECT Date FROM py)) AS op)
SELECT 'Current', nullif(qc, 0), nullif(oc, 0) FROM m
UNION ALL SELECT 'YTD', qy, nullif(oy, 0) FROM m
UNION ALL SELECT 'PY', qp, nullif(op, 0) FROM m
UNION ALL SELECT 'YOY', coalesce(qc, 0) - coalesce(qp, 0), oc - op FROM m
ORDER BY 1

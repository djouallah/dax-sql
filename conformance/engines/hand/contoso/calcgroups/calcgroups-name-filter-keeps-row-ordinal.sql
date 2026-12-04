-- 2024, rows Current (0) and PY (2): n counts items named PY with the row's ordinal; nAll ignores the ordinal; s is the PY item.
WITH items(item, ord) AS (VALUES ('Current', 0), ('PY', 2)),
     sel AS (SELECT Date FROM "Date" WHERE Year = 2024),
     py AS (SELECT DISTINCT CAST(s.Date - INTERVAL 1 YEAR AS DATE) AS Date FROM sel s
            WHERE CAST(s.Date - INTERVAL 1 YEAR AS DATE) IN (SELECT Date FROM "Date")),
     p AS (SELECT sum(Amount) AS v FROM Sales WHERE OrderDate IN (SELECT Date FROM py))
SELECT i.item, i.ord,
       CASE WHEN i.item = 'PY' THEN 1 END,
       1,
       p.v
FROM items i, p

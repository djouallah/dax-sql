-- Per quarter (every year) and Date's blank row:
-- m0: YoY % against DATEADD -1 YEAR (the quarter's dates one year back, kept to the Date table);
-- m1: OPENINGBALANCEQUARTER: on hand at the day before the start of the quarter of the first date.
WITH sa AS (SELECT s."Order Date" AS dt, d.Quarter, s.Quantity * s."Net Price" AS a
            FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"),
q AS (SELECT Quarter, min(Date) AS first FROM "Date" GROUP BY Quarter),
v AS (SELECT q.Quarter,
        (SELECT sum(a) FROM sa WHERE sa.Quarter = q.Quarter) AS c,
        (SELECT sum(a) FROM sa WHERE sa.Quarter = q.Quarter AND sa.dt + INTERVAL 1 YEAR IN (SELECT Date FROM "Date")) AS p,
        (SELECT sum(i."On Hand") FROM Inventory i
          WHERE i.Date = date_trunc('quarter', q.first) - INTERVAL 1 DAY
            AND i.Date IN (SELECT Date FROM "Date")) AS ob
      FROM q)
SELECT Quarter, CASE WHEN c IS NOT NULL AND p IS NOT NULL AND p <> 0 THEN (c - p) / p END, ob FROM v
UNION ALL SELECT NULL, NULL, NULL

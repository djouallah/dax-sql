-- Per quarter: sales of the year before; the target total summed over the colors (blank row's included).
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
py AS (SELECT d.Quarter, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
       WHERE d."Date" + INTERVAL 1 YEAR IN (SELECT "Date" FROM "Date") GROUP BY d.Quarter),
r AS (SELECT q.Quarter, py.v AS m0,
             (SELECT count(*) FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL)) * (SELECT sum(Target) FROM CityTarget) AS m1
      FROM q LEFT JOIN py ON py.Quarter = q.Quarter)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

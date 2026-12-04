-- For each month of 2024, from its last day e: the dates of the Date table in (e - 1 month, e],
-- (e - 3 months, e], (e - 1 year, e] and [e, e + 1 month), and the sales of the quarter back.
WITH m AS (SELECT "Year Month" AS ym, max(Date) AS e FROM "Date" WHERE Year = 2024 GROUP BY ALL),
-- A shift from a month's last day lands on a month's last day.
sh AS (SELECT ym, e, e = last_day(e) AS eom FROM m),
w AS (SELECT ym, e,
        CASE WHEN eom THEN last_day(e - INTERVAL 1 MONTH) ELSE CAST(e - INTERVAL 1 MONTH AS DATE) END AS m1,
        CASE WHEN eom THEN last_day(e - INTERVAL 3 MONTH) ELSE CAST(e - INTERVAL 3 MONTH AS DATE) END AS q1,
        CASE WHEN eom THEN last_day(e - INTERVAL 1 YEAR) ELSE CAST(e - INTERVAL 1 YEAR AS DATE) END AS y1,
        CASE WHEN eom THEN last_day(e + INTERVAL 1 MONTH) ELSE CAST(e + INTERVAL 1 MONTH AS DATE) END AS f1 FROM sh),
g AS (
  SELECT ym,
    (SELECT min(Date) FROM "Date" WHERE Date > m1 AND Date <= e) AS a,
    (SELECT min(Date) FROM "Date" WHERE Date > q1 AND Date <= e) AS b,
    (SELECT min(Date) FROM "Date" WHERE Date > y1 AND Date <= e) AS c,
    (SELECT nullif(count(*), 0) FROM "Date" WHERE Date > y1 AND Date <= e) AS d,
    (SELECT nullif(count(*), 0) FROM "Date" WHERE Date >= e AND Date < f1) AS f,
    (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" > q1 AND "Order Date" <= e) AS s
  FROM w)
SELECT * FROM g WHERE COALESCE(a::VARCHAR, b::VARCHAR, c::VARCHAR, d::VARCHAR, f::VARCHAR, s::VARCHAR) IS NOT NULL
ORDER BY ym

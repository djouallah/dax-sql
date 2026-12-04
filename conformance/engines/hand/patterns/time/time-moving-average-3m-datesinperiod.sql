-- 2023-2024 by month: sales, and the average monthly sales over the three months to the month's
-- last date (DATESINPERIOD reaches before the filtered years; from a month end, whole months).
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS last FROM "Date" WHERE Year IN (2023, 2024) GROUP BY 1),
amt AS (SELECT d.YearMonth AS ymk, d."Date" AS dt, s.Quantity * s."Net Price" AS a
        FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
g AS (SELECT m.ym,
  (SELECT sum(a) FROM amt JOIN "Date" d ON d."Date" = amt.dt WHERE d."Year Month" = m.ym) AS sales,
  (SELECT avg(x) FROM (SELECT sum(a) AS x FROM amt
     WHERE dt > CASE WHEN m.last = last_day(m.last) THEN (date_trunc('month', m.last) - INTERVAL 2 MONTH)::DATE - 1
                     ELSE (m.last - INTERVAL 3 MONTH)::DATE END AND dt <= m.last GROUP BY ymk)) AS mavg
  FROM m)
SELECT * FROM g WHERE sales IS NOT NULL OR mavg IS NOT NULL ORDER BY ym

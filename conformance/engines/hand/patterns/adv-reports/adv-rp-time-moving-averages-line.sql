-- 2024, per Year Month: the average monthly sales over the three months ending at the month's end;
-- sales of the 30 days ending there; sales of the 12 months ending there (after EDATE(d, -12));
-- sales of the month's last day with sales.
WITH m AS (SELECT "Year Month" AS ym, MAX("Date")::DATE AS hi FROM "Date" WHERE "Year" = 2024 GROUP BY 1),
s AS (SELECT s."Order Date"::DATE AS d, d.YearMonth AS ymk, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
core AS (
  SELECT m.ym,
    (SELECT AVG(v) FROM (SELECT SUM(amt) AS v FROM s
       WHERE s.d > CASE WHEN m.hi = last_day(m.hi) THEN last_day((m.hi - INTERVAL 3 MONTH)::DATE) ELSE (m.hi - INTERVAL 3 MONTH)::DATE END
         AND s.d <= m.hi GROUP BY ymk)) AS mavg,
    (SELECT SUM(amt) FROM s WHERE s.d > m.hi - 30 AND s.d <= m.hi) AS r30,
    (SELECT SUM(amt) FROM s WHERE s.d > (m.hi - INTERVAL 12 MONTH)::DATE AND s.d <= m.hi) AS r12,
    (SELECT SUM(amt) FROM s WHERE s.d = (SELECT MAX(d) FROM s x WHERE x.d BETWEEN date_trunc('month', m.hi)::DATE AND m.hi)) AS lastday
  FROM m
)
SELECT ym, mavg, r30, r12, lastday FROM core
WHERE mavg IS NOT NULL OR r30 IS NOT NULL OR r12 IS NOT NULL OR lastday IS NOT NULL ORDER BY ym

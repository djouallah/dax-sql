-- 2023 by year and month: the previous month among 2023's months (none before January), and the
-- previous calendar month's sales (December 2022 for January).
WITH ms AS (SELECT Year AS y, Month AS m, make_date(Year, Month, 1) AS first FROM "Date" GROUP BY Year, Month),
amt AS (SELECT date_trunc('month', s."Order Date")::DATE AS first, s.Quantity * s."Net Price" AS a FROM Sales s),
ps AS (SELECT ms.*, (SELECT sum(a) FROM amt WHERE amt.first = ms.first) AS sales FROM ms),
sel AS (SELECT y, m, first, lag(sales) OVER (ORDER BY y, m) AS opm FROM ps WHERE y = 2023),
g AS (SELECT sel.y, sel.m, sel.opm,
  (SELECT sum(a) FROM amt WHERE amt.first = (sel.first - INTERVAL 1 MONTH)::DATE) AS dpm FROM sel)
SELECT * FROM g WHERE opm IS NOT NULL OR dpm IS NOT NULL ORDER BY y, m

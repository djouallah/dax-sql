-- Per fct_region REGIONID, date and time of the range: fct_region[date] is filtered, so
-- [Reads 5 minutes regional] holds: [Average price] = AVERAGE(price), [Net interchange MW] =
-- AVERAGE(net_interchange). Rows with both blank are dropped.
SELECT REGIONID, date, time, avg(price) AS price, avg(net_interchange) AS net
FROM fct_region
WHERE date >= DATE '2026-08-09' AND date <= DATE '2026-08-11'
GROUP BY REGIONID, date, time
HAVING avg(price) IS NOT NULL OR avg(net_interchange) IS NOT NULL

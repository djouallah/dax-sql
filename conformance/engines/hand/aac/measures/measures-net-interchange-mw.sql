-- [Net interchange MW]: daily averages weighted 288 up to fct_region_daily's newest day, the
-- 5-minute reads after it; window 1-13 Aug
WITH last AS (SELECT max(date) AS d FROM fct_region_daily),
dly AS (SELECT REGIONID, 288 * sum(net_interchange) AS s, 288 * count(net_interchange) AS n FROM fct_region_daily
        WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY ALL),
fiv AS (SELECT REGIONID, sum(net_interchange) AS s, count(net_interchange) AS n FROM fct_region
        WHERE date > (SELECT d FROM last) AND date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY ALL),
t AS (SELECT r.Region,
        CASE WHEN dly.s IS NULL AND fiv.s IS NULL THEN NULL ELSE coalesce(dly.s, 0) + coalesce(fiv.s, 0) END AS s,
        nullif(coalesce(dly.n, 0) + coalesce(fiv.n, 0), 0) AS n
      FROM dim_region r LEFT JOIN dly ON dly.REGIONID = r.Region LEFT JOIN fiv ON fiv.REGIONID = r.Region)
SELECT Region, round(s::DOUBLE / n, 4) FROM t WHERE s IS NOT NULL AND n IS NOT NULL

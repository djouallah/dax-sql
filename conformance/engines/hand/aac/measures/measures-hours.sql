-- [Hours] per region, window 7-13 Aug: 24 per fct_region_daily day, plus distinct (date, time) of
-- fct_region after its newest day / 12
WITH last AS (SELECT max(date) AS d FROM fct_region_daily),
dly AS (SELECT REGIONID, 24 * count(DISTINCT date) AS v FROM fct_region_daily
        WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' GROUP BY ALL),
fiv AS (SELECT REGIONID, count(DISTINCT (date, time))::DOUBLE / 12 AS v FROM fct_region
        WHERE date > (SELECT d FROM last) AND date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' GROUP BY ALL)
SELECT r.Region, coalesce(dly.v, 0) + coalesce(fiv.v, 0)
FROM dim_region r LEFT JOIN dly ON dly.REGIONID = r.Region LEFT JOIN fiv ON fiv.REGIONID = r.Region
WHERE dly.v IS NOT NULL OR fiv.v IS NOT NULL

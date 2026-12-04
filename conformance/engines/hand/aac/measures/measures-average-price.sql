-- [Average price] per region over 2026-08-01..13: whole days weigh 288 intervals, after the newest
-- whole regional day the 5-minute prices.
WITH lr AS (SELECT max(date) AS d FROM fct_region_daily),
dd AS (SELECT REGIONID, 288 * sum(price) AS s, 288 * count(price) AS c FROM fct_region_daily
       WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY REGIONID),
ff AS (SELECT r.REGIONID, sum(r.price) AS s, count(r.price) AS c FROM fct_region r, lr
       WHERE r.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' AND r.date > lr.d GROUP BY r.REGIONID),
m AS (SELECT g.Region,
        CASE WHEN dd.s IS NULL AND ff.s IS NULL THEN NULL ELSE coalesce(dd.s, 0) + coalesce(ff.s, 0) END AS s,
        CASE WHEN dd.c IS NULL AND ff.c IS NULL THEN NULL ELSE coalesce(dd.c, 0) + coalesce(ff.c, 0) END AS c
      FROM dim_region g LEFT JOIN dd ON dd.REGIONID = g.Region LEFT JOIN ff ON ff.REGIONID = g.Region)
SELECT Region, round(s / nullif(c, 0), 4) FROM m WHERE s IS NOT NULL AND nullif(c, 0) IS NOT NULL

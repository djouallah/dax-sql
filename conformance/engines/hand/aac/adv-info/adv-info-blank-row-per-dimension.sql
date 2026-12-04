-- On a Direct Lake model every table on the one side of a relationship has its blank row,
-- whether or not a key on the many side is unmatched: VALUES counts its keys and the blank row,
-- DISTINCT its keys only. All six (dim_duid, dim_calendar, dim_region, dim_time,
-- dim_interconnector, dim_month) are on the one side of a relationship in model.bim.
WITH du AS (SELECT count(DISTINCT DUID) + 1 AS vals, count(DISTINCT DUID) AS dist FROM dim_duid),
     ca AS (SELECT count(DISTINCT date) + 1 AS vals, count(DISTINCT date) AS dist FROM dim_calendar),
     re AS (SELECT count(DISTINCT Region) + 1 AS vals, count(DISTINCT Region) AS dist FROM dim_region),
     ti AS (SELECT count(DISTINCT time) + 1 AS vals, count(DISTINCT time) AS dist FROM dim_time),
     ic AS (SELECT count(DISTINCT interconnector) + 1 AS vals, count(DISTINCT interconnector) AS dist FROM dim_interconnector),
     mo AS (SELECT count(DISTINCT month) + 1 AS vals, count(DISTINCT month) AS dist FROM dim_month)
SELECT du.vals - du.dist, ca.vals - ca.dist, re.vals - re.dist, ti.vals - ti.dist, ic.vals - ic.dist, mo.vals - mo.dist
FROM du, ca, re, ti, ic, mo

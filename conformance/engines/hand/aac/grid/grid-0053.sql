-- Per Storage (every group of dim_duid): Registered MW, and Average MW of their fct_summary rows.
WITH a AS (SELECT Storage, sum(RegCapMW) AS mw FROM dim_duid GROUP BY Storage),
b AS (SELECT u.Storage, avg(f.mw)::DECIMAL(18,4) AS av FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID GROUP BY u.Storage)
SELECT a.Storage, a.mw, b.av FROM a LEFT JOIN b ON b.Storage IS NOT DISTINCT FROM a.Storage

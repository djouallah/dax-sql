-- each fact on its own: no chasm fan-out
WITH g AS (SELECT DISTINCT Storage FROM dim_duid),
     x AS (SELECT d.Storage, count(DISTINCT f.date) AS x FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Storage),
     y AS (SELECT d.Storage, avg(f.output_mwh) AS y FROM fct_summary_daily f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Storage)
SELECT g.Storage, x.x, y.y FROM g LEFT JOIN x ON x.Storage = g.Storage LEFT JOIN y ON y.Storage = g.Storage

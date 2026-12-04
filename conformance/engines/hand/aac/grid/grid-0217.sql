-- plants with fct_summary_daily rows; b: the plant's dim_duid rows that have daily rows, each once
WITH s AS (SELECT d.Plant, avg(f.output_mwh) AS a FROM fct_summary_daily f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Plant),
     b AS (SELECT Plant, sum(StorageMWh) AS b FROM dim_duid WHERE DUID IN (SELECT DUID FROM fct_summary_daily) GROUP BY Plant)
SELECT s.Plant, s.a, b.b FROM s LEFT JOIN b ON b.Plant IS NOT DISTINCT FROM s.Plant

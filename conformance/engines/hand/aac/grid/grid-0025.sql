-- every plant (COUNTROWS(dim_duid)); b over the plant's fct_summary rows
WITH a AS (SELECT Plant, sum(StorageMWh) AS a FROM dim_duid GROUP BY Plant),
     b AS (SELECT d.Plant, round(avg(f.mw), 4) AS b FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Plant)
SELECT a.Plant, a.a, b.b FROM a LEFT JOIN b ON b.Plant = a.Plant

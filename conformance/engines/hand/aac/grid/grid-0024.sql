-- b: dim_duid rows of the plant that have fct_summary rows, each counted once
WITH s AS (SELECT d.Plant, round(avg(f.price), 4) AS a FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Plant),
     b AS (SELECT Plant, sum(StorageMWh) AS b FROM dim_duid WHERE DUID IN (SELECT DUID FROM fct_summary) GROUP BY Plant)
SELECT s.Plant, s.a, b.b FROM s LEFT JOIN b ON b.Plant = s.Plant

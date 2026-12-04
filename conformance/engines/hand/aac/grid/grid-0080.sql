-- b: each unit with summary rows counted once
WITH a AS (SELECT d.Storage, round(avg(f.price), 4) AS a FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Storage),
     b AS (SELECT Storage, sum(RegCapMW) AS b FROM dim_duid WHERE DUID IN (SELECT DUID FROM fct_summary) GROUP BY Storage)
SELECT a.Storage, a.a, b.b FROM a LEFT JOIN b ON b.Storage IS NOT DISTINCT FROM a.Storage

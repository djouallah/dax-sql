WITH a AS (SELECT Owner, sum(StorageMWh) AS a FROM dim_duid GROUP BY Owner),
     b AS (SELECT d.Owner, sum(f.curtailed_mwh) AS b FROM fct_curtailment f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Owner)
SELECT a.Owner, a.a, b.b FROM a LEFT JOIN b ON b.Owner IS NOT DISTINCT FROM a.Owner

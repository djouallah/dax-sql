SELECT d.Storage, round(avg(f.mw), 4) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID
WHERE f.DUID IS NOT NULL AND f.DUID <> '' GROUP BY d.Storage

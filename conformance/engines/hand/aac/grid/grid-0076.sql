SELECT d.Renewable, round(avg(f.price), 4) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID
WHERE d.latitude IS DISTINCT FROM -38.7608 GROUP BY d.Renewable

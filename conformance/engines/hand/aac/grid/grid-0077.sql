SELECT d.Renewable, round(avg(f.mw), 4) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID
WHERE f.time IN (1200, 1900) GROUP BY d.Renewable

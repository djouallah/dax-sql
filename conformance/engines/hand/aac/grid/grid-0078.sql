SELECT d.Renewable, f.time, count(DISTINCT f.date) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Renewable, f.time

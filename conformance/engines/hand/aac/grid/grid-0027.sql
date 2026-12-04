SELECT r.State, round(avg(f.mw), 4) AS v
FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID JOIN dim_region r ON r.Region = d.Region
GROUP BY r.State

SELECT (SELECT nullif(count(DISTINCT f.date), 0) FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID) AS v

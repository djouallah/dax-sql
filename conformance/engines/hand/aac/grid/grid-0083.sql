SELECT r.State, avg(f.output_mwh) AS v FROM fct_summary_daily f
JOIN dim_duid d ON d.DUID = f.DUID JOIN dim_region r ON r.Region = d.Region GROUP BY r.State

SELECT r.Region, sum(h.mwh) AS v FROM fct_summary_hourly h
JOIN dim_duid d ON h.DUID = d.DUID JOIN dim_region r ON d.Region = r.Region GROUP BY r.Region

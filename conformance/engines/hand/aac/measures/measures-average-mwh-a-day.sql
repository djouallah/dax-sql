SELECT DUID, avg(output_mwh) FROM fct_summary_daily GROUP BY DUID HAVING avg(output_mwh) IS NOT NULL

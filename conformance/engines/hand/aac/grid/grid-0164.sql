SELECT d.DUID, count(*) AS a,
  (SELECT avg(s.output_mwh) FROM fct_summary_daily s WHERE s.DUID = d.DUID) AS b
FROM dim_duid d GROUP BY d.DUID

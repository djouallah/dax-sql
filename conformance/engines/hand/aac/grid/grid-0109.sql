SELECT d.Classification, count(*) AS a,
  (SELECT sum(f.available_mwh) FROM fct_curtailment f JOIN dim_duid d2 ON f.DUID = d2.DUID
   WHERE d2.Classification IS NOT DISTINCT FROM d.Classification) AS b
FROM dim_duid d GROUP BY d.Classification

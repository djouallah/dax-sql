SELECT f.date, count(DISTINCT d.DUID) AS v FROM fct_curtailment f JOIN dim_duid d ON f.DUID = d.DUID GROUP BY f.date

-- b: the units that have curtailment rows in the State (the table filter on fct_curtailment)
SELECT d.State, sum(f.curtailed_mwh) AS a, count(DISTINCT d.DUID) AS b
FROM fct_curtailment f JOIN dim_duid d ON f.DUID = d.DUID GROUP BY d.State

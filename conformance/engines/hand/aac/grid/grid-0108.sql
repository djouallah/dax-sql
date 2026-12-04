-- per Owner of the units curtailed: available MWh, and the units reached by those rows
SELECT d.Owner, sum(f.available_mwh) AS a, count(DISTINCT d.DUID) AS b
FROM fct_curtailment f JOIN dim_duid d ON f.DUID = d.DUID GROUP BY d.Owner

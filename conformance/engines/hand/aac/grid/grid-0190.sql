-- a: average output a day per unit; b: 1 for a unit with daily rows
SELECT d.DUID, avg(f.output_mwh) AS a, count(DISTINCT d.DUID) AS b
FROM dim_duid d JOIN fct_summary_daily f ON f.DUID = d.DUID GROUP BY d.DUID

-- per Participant of the units with hourly rows: their output, and how many such units
SELECT d.Participant, sum(f.mwh) AS a, count(DISTINCT d.DUID) AS b
FROM dim_duid d JOIN fct_summary_hourly f ON f.DUID = d.DUID GROUP BY d.Participant

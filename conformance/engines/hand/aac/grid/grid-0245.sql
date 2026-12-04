-- every Participant (COUNTROWS(dim_duid)); b over its fct_summary_hourly rows
WITH a AS (SELECT Participant, sum(RegCapMW) AS a FROM dim_duid GROUP BY Participant),
     b AS (SELECT d.Participant, sum(f.mwh) AS b FROM fct_summary_hourly f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Participant)
SELECT a.Participant, a.a, b.b FROM a LEFT JOIN b ON b.Participant IS NOT DISTINCT FROM a.Participant

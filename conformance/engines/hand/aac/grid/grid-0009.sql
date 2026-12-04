-- [Storage MWh] > 0 per Participant (blank > 0 is false)
SELECT Participant, sum(RegCapMW) AS v FROM dim_duid GROUP BY Participant HAVING sum(StorageMWh) > 0

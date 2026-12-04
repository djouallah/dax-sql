SELECT Participant, sum(StorageMWh) AS v FROM dim_duid GROUP BY Participant HAVING sum(StorageMWh) IS NOT NULL

SELECT Renewable, sum(StorageMWh) AS v FROM dim_duid GROUP BY Renewable ORDER BY Renewable NULLS FIRST

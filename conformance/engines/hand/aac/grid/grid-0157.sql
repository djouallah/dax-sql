SELECT Renewable, sum(StorageMWh) AS v FROM dim_duid GROUP BY Renewable
